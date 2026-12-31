import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import sharp from "sharp";
import type { S3 } from "@webiny/aws-sdk/client-s3/index.js";
import type { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { getImageKey } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/index.js";
import { Asset } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js";
import { AssetRequest } from "@webiny/api-file-manager/delivery/AssetDelivery/AssetRequest.js";
import { SharpTransform } from "~/assetDelivery/s3/SharpTransform.js";

const KEY = "tenants/root/files/abc/photo.png";

interface ObjectParams {
    Key: string;
    Body?: Buffer;
}

const createTransform = (objects: Map<string, Buffer>, imageMetadata: Record<string, unknown>) => {
    const s3 = {
        getObject: async ({ Key }: ObjectParams) => {
            const contents = objects.get(Key);
            if (!contents) {
                throw new Error("NoSuchKey");
            }
            return { Body: { transformToByteArray: async () => contents } };
        },
        putObject: async ({ Key, Body }: ObjectParams) => {
            objects.set(Key, Body!);
        }
    } as unknown as S3;
    const identityContext = {
        withoutAuthorization: (cb: () => unknown) => cb()
    } as unknown as IdentityContext.Interface;
    const getFile = {
        execute: async () => ({
            isFail: () => false,
            value: { metadata: { image: imageMetadata } }
        })
    } as unknown as GetFileUseCase.Interface;
    const config = { imageResizeWidths: [128], presignedUrlTtl: 1, assetStreamingMaxSize: 1 };

    return new SharpTransform(s3, "bucket", config, identityContext, getFile);
};

describe("SharpTransform", () => {
    it("should crop a rotated photo as people see it and skip copies made before", async () => {
        const right = await sharp({
            create: { width: 400, height: 400, channels: 3, background: "blue" }
        })
            .png()
            .toBuffer();
        // Red on the left and blue on the right. The tag turns it, so blue is shown at the bottom.
        const original = await sharp({
            create: { width: 800, height: 400, channels: 3, background: "red" }
        })
            .composite([{ input: right, left: 400, top: 0 }])
            .withMetadata({ orientation: 6 })
            .png()
            .toBuffer();
        const staleKey = getImageKey({ key: KEY, transformations: { width: 128 } });
        const objects = new Map([[staleKey, Buffer.from("stale copy")]]);
        const asset = new Asset({
            id: "abc",
            tenant: "root",
            key: KEY,
            size: original.length,
            contentType: "image/png"
        });
        asset.setContentsReader({ read: async () => original });
        const createRequest = (options: Record<string, unknown>) => {
            return new AssetRequest({ key: KEY, context: { url: `/files/${KEY}` }, options });
        };
        const transform = createTransform(objects, { orientation: 6 });

        const resized = await transform.handle(createRequest({ width: "128" }), asset);
        const cropped = await transform.handle(
            createRequest({ width: "128", crop: "0.5,0,0,0" }),
            asset
        );

        const resizedContents = await resized.getContents();
        const resizedMetadata = await sharp(resizedContents).metadata();
        expect(resizedMetadata.autoOrient).toEqual({ width: 128, height: 256 });

        const croppedContents = await cropped.getContents();
        const croppedMetadata = await sharp(croppedContents).metadata();
        const { dominant } = await sharp(croppedContents).stats();
        expect(croppedMetadata.autoOrient).toEqual({ width: 128, height: 128 });
        expect(dominant.b).toBeGreaterThan(200);
        expect(dominant.r).toBeLessThan(50);
    });
});
