import type { S3 } from "@webiny/aws-sdk/client-s3/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { contentTypeForFormat } from "@webiny/api-file-manager/features/assetDelivery/transformation/index.js";
import { DEFAULT_IMAGE_QUALITY } from "@webiny/api-file-manager/features/assetDelivery/transformation/index.js";
import { type ImageFormat } from "@webiny/api-file-manager/features/assetDelivery/transformation/index.js";
import type { AssetImageEdit } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/imageTypes.js";
import type { Framing } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/imageTypes.js";
import type { ImageRequestOptions } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/imageTypes.js";
import { normalizeImageOptions } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/normalizeImageOptions.js";
import { CallableContentsReader } from "@webiny/api-file-manager/features/assetDelivery/transformation/index.js";
import { AssetKeyGenerator } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/index.js";
import { ImageAssetTypeHandler } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/index.js";
import type { Asset } from "@webiny/api-file-manager/delivery/AssetDelivery/Asset.js";
import type { AssetRequest } from "@webiny/api-file-manager/delivery/AssetDelivery/AssetRequest.js";
import type { SharpTransformer } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/SharpTransformer.js";
import { S3Client } from "~/assetDelivery/abstractions.js";
import { S3Bucket } from "~/assetDelivery/abstractions.js";
import { S3AssetDeliveryConfig } from "~/assetDelivery/abstractions.js";
import type { IS3AssetDeliveryConfig } from "~/assetDelivery/abstractions.js";

type TransformOptions = Omit<ImageRequestOptions, "original" | "crop" | "focal" | "aspectRatio">;

const hasTransform = (options: TransformOptions): boolean => {
    return (
        options.width !== undefined || options.format !== undefined || options.quality !== undefined
    );
};

export class SharpTransform implements ImageAssetTypeHandler.Interface {
    private readonly s3: S3;
    private readonly bucket: string;
    private readonly imageResizeWidths: number[];
    private readonly imageQuality: Record<ImageFormat, number>;
    private readonly identityContext: IdentityContext.Interface;
    private readonly getFile: GetFileUseCase.Interface;
    private transformer?: SharpTransformer;

    constructor(
        s3: S3,
        bucket: string,
        config: IS3AssetDeliveryConfig,
        identityContext: IdentityContext.Interface,
        getFile: GetFileUseCase.Interface
    ) {
        this.s3 = s3;
        this.bucket = bucket;
        this.imageResizeWidths = config.imageResizeWidths;
        this.imageQuality = { ...DEFAULT_IMAGE_QUALITY, ...(config.imageQuality ?? {}) };
        this.identityContext = identityContext;
        this.getFile = getFile;
    }

    private async getTransformer(): Promise<SharpTransformer> {
        if (!this.transformer) {
            const { SharpTransformer } =
                await import("@webiny/api-file-manager/features/assetDelivery/assetTypes/image/SharpTransformer.js");
            this.transformer = new SharpTransformer();
        }
        return this.transformer;
    }

    async handle(assetRequest: AssetRequest, asset: Asset): Promise<Asset> {
        const rawQuery = assetRequest.getOptions() as Record<string, any>;
        const acceptHeader = assetRequest.getContext<{ accept?: string }>().accept;
        // oxlint-disable-next-line typescript/no-unused-vars
        const { original, crop, focal, aspectRatio, ...options } = normalizeImageOptions(
            rawQuery,
            acceptHeader
        );

        const assetCrop = await this.loadAssetCrop(asset.getId());
        const framing: Framing = {
            crop: crop ?? assetCrop,
            focal,
            aspectRatio
        };

        const transformedAsset = asset.clone();

        if (hasTransform(options)) {
            return this.transformAsset(transformedAsset, options, framing);
        }

        return this.optimizeAsset(transformedAsset, framing);
    }

    private async loadAssetCrop(fileId: string) {
        const result = await this.identityContext.withoutAuthorization(() =>
            this.getFile.execute(fileId)
        );

        if (result.isFail()) {
            return undefined;
        }

        const imageEdit = result.value.metadata?.image as AssetImageEdit | undefined;
        return imageEdit?.crop;
    }

    private async transformAsset(asset: Asset, options: TransformOptions, framing: Framing) {
        const assetKey = AssetKeyGenerator.create(asset, framing);
        const transformedAssetKey = assetKey.getTransformedImageKey(options);

        const contentType = options.format
            ? contentTypeForFormat(options.format)
            : asset.getContentType();

        try {
            const { Body } = await this.s3.getObject({
                Bucket: this.bucket,
                Key: transformedAssetKey
            });

            if (!Body) {
                throw new Error(`Missing image body!`);
            }

            const buffer = Buffer.from(await Body.transformToByteArray());

            const newAsset = asset.withProps({ size: buffer.length, contentType });
            newAsset.setContentsReader(CallableContentsReader.create(() => buffer));

            console.log(`Return a previously transformed asset`, {
                key: transformedAssetKey,
                size: newAsset.getSize()
            });

            return newAsset;
        } catch {
            const optimizedImage = await this.optimizeAsset(asset, framing);

            console.log(`Transform the asset`, options);
            const baseBuffer = await optimizedImage.getContents();
            const transformer = await this.getTransformer();
            const { buffer: transformedBuffer, contentType: outputContentType } =
                await transformer.transformBuffer({
                    buffer: baseBuffer,
                    animated: this.isAssetAnimated(asset),
                    sourceContentType: asset.getContentType(),
                    widths: this.imageResizeWidths,
                    options,
                    qualityDefaults: this.imageQuality
                });

            const newAsset = asset.withProps({
                size: transformedBuffer.length,
                contentType: outputContentType
            });
            newAsset.setContentsReader(CallableContentsReader.create(() => transformedBuffer));

            await this.s3.putObject({
                Bucket: this.bucket,
                Key: transformedAssetKey,
                ContentType: newAsset.getContentType(),
                Body: await newAsset.getContents()
            });

            console.log(`Return the transformed asset`, {
                key: transformedAssetKey,
                size: newAsset.getSize(),
                contentType: newAsset.getContentType()
            });

            return newAsset;
        }
    }

    private async optimizeAsset(asset: Asset, framing: Framing) {
        console.log("Optimize asset", {
            id: asset.getId(),
            key: asset.getKey(),
            size: asset.getSize(),
            type: asset.getContentType()
        });

        const assetKey = AssetKeyGenerator.create(asset, framing);
        const optimizedAssetKey = assetKey.getOptimizedImageKey();

        try {
            const { Body } = await this.s3.getObject({
                Bucket: this.bucket,
                Key: optimizedAssetKey
            });

            if (!Body) {
                throw new Error(`Missing image body!`);
            }

            console.log("Return a previously optimized asset", optimizedAssetKey);

            const buffer = Buffer.from(await Body.transformToByteArray());

            const newAsset = asset.withProps({ size: buffer.length });
            newAsset.setContentsReader(CallableContentsReader.create(() => buffer));

            return newAsset;
        } catch {
            console.log("Create an optimized version of the original asset", asset.getKey());
            let buffer = await asset.getContents();

            const transformer = await this.getTransformer();
            const framed = await transformer.extractFramedRegion(buffer, framing);
            const cropped = framed !== buffer;
            buffer = framed;

            const contentType = asset.getContentType();
            const canOptimize =
                contentType === "image/png" ||
                contentType === "image/jpeg" ||
                contentType === "image/jpg";

            if (!canOptimize && !cropped) {
                console.log(`No optimizations defined for ${contentType}`);
                return asset;
            }

            let finalBuffer = buffer;
            if (canOptimize) {
                const pipeline =
                    contentType === "image/png"
                        ? await transformer.optimizePng(buffer)
                        : await transformer.optimizeJpeg(buffer);
                finalBuffer = await pipeline.toBuffer();
            }

            console.log("Optimized asset size", finalBuffer.length);

            const newAsset = asset.withProps({ size: finalBuffer.length });
            newAsset.setContentsReader(CallableContentsReader.create(() => finalBuffer));

            await this.s3.putObject({
                Bucket: this.bucket,
                Key: optimizedAssetKey,
                ContentType: newAsset.getContentType(),
                Body: await newAsset.getContents()
            });

            return newAsset;
        }
    }

    private isAssetAnimated(asset: Asset) {
        return ["gif", "webp"].includes(asset.getExtension());
    }
}

export const SharpTransformImpl = ImageAssetTypeHandler.createImplementation({
    implementation: SharpTransform,
    dependencies: [S3Client, S3Bucket, S3AssetDeliveryConfig, IdentityContext, GetFileUseCase]
});
