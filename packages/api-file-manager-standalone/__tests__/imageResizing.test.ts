import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import sharp from "sharp";
import { Container } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { AssetProcessor } from "@webiny/api-file-manager/features/assetDelivery/abstractions.js";
import { ImageAssetType } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/ImageAssetType.js";
import { getImageKey } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/index.js";
import { TransformationAssetProcessor } from "@webiny/api-file-manager/features/assetDelivery/transformation/TransformationAssetProcessor.js";
import { Asset } from "@webiny/api-file-manager/exports/api/file-manager/assetDelivery.js";
import { AssetRequest } from "@webiny/api-file-manager/delivery/AssetDelivery/AssetRequest.js";
import { ObjectStorage } from "@webiny/api-object-storage";
import { createLocalAssetDeliveryFeature } from "~/assetDelivery/feature.js";
import { ObjectStorageContentsReader } from "~/assetDelivery/ObjectStorageContentsReader.js";
import { makeLogger } from "./utils/helpers.js";
import { TENANT_ID } from "./utils/helpers.js";
import { storageBackends } from "./utils/storageBackends.js";

const KEY = `tenants/${TENANT_ID}/files/abc/photo.png`;

const createContainer = (
    storage: ObjectStorage.Interface,
    imageMetadata?: Record<string, unknown>
) => {
    const container = new Container();
    const logger = makeLogger();
    const identityContext = {
        withoutAuthorization: (cb: () => unknown) => cb()
    } as unknown as IdentityContext.Interface;
    // Without image metadata the file can't be loaded, so there is no saved crop to apply.
    const getFile = {
        execute: async () => ({
            isFail: () => imageMetadata === undefined,
            value: { metadata: { image: imageMetadata } }
        })
    } as unknown as GetFileUseCase.Interface;
    // The same processor `AssetDeliveryFeature` registers, so a missing handler is hidden here too.
    const processor = new TransformationAssetProcessor(container);

    container.registerInstance(ObjectStorage, storage);
    container.registerInstance(Logger, logger);
    container.registerInstance(IdentityContext, identityContext);
    container.registerInstance(GetFileUseCase, getFile);
    container.register(ImageAssetType);
    container.registerInstance(AssetProcessor, processor);

    createLocalAssetDeliveryFeature().register(container);

    return container;
};

const createAsset = (storage: ObjectStorage.Interface, size: number) => {
    const asset = new Asset({
        id: "abc",
        tenant: TENANT_ID,
        key: KEY,
        size,
        contentType: "image/png"
    });
    const reader = ObjectStorageContentsReader.create(storage);
    asset.setContentsReader(reader);
    return asset;
};

const createRequest = (options: Record<string, unknown>) => {
    return new AssetRequest({
        key: KEY,
        context: { url: `/files/${KEY}` },
        options
    });
};

const createOriginal = () => {
    return sharp({
        create: { width: 1000, height: 500, channels: 3, background: "#3574f0" }
    })
        .png()
        .toBuffer();
};

// Stored as 800x400 with red on the left and blue on the right. The tag turns it, so people see
// 400x800 with red at the top and blue at the bottom.
const createRotatedOriginal = async () => {
    const right = await sharp({
        create: { width: 400, height: 400, channels: 3, background: "blue" }
    })
        .png()
        .toBuffer();

    return sharp({ create: { width: 800, height: 400, channels: 3, background: "red" } })
        .composite([{ input: right, left: 400, top: 0 }])
        .withMetadata({ orientation: 6 })
        .png()
        .toBuffer();
};

describe.each(storageBackends)("image resizing: $name", backend => {
    beforeEach(async () => {
        await backend.setup();
    });

    afterEach(async () => {
        await backend.cleanup();
    });

    it("should resize an image asked for with a width", async () => {
        const storage = backend.storage();
        const original = await createOriginal();
        await storage.put(KEY, original);

        const container = createContainer(storage);
        const processor = container.resolve(AssetProcessor);
        const asset = createAsset(storage, original.length);
        const request = createRequest({ width: "128" });

        const resized = await processor.process(request, asset);

        const contents = await resized.getContents();
        const metadata = await sharp(contents).metadata();
        expect(metadata.width).toBe(128);
        expect(metadata.height).toBe(64);
    });

    it("should serve the second request for the same width from the stored copy", async () => {
        const storage = backend.storage();
        const original = await createOriginal();
        await storage.put(KEY, original);

        const container = createContainer(storage);
        const processor = container.resolve(AssetProcessor);

        const firstAsset = createAsset(storage, original.length);
        const firstRequest = createRequest({ width: "128" });
        const first = await processor.process(firstRequest, firstAsset);
        const firstContents = await first.getContents();

        // The original is gone, so only a stored resized copy can answer.
        await storage.delete(KEY);

        const secondAsset = createAsset(storage, original.length);
        const secondRequest = createRequest({ width: "128" });
        const second = await processor.process(secondRequest, secondAsset);
        const secondContents = await second.getContents();

        expect(secondContents.equals(firstContents)).toBe(true);
    });

    it("should apply the saved crop to a rotated photo as people see it", async () => {
        const storage = backend.storage();
        const original = await createRotatedOriginal();
        await storage.put(KEY, original);

        const container = createContainer(storage, {
            orientation: 6,
            crop: { top: 0.5, left: 0, bottom: 0, right: 0 }
        });
        const processor = container.resolve(AssetProcessor);
        const asset = createAsset(storage, original.length);
        const request = createRequest({ width: "128" });

        const cropped = await processor.process(request, asset);

        const contents = await cropped.getContents();
        const metadata = await sharp(contents).metadata();
        const { dominant } = await sharp(contents).stats();
        expect(metadata.autoOrient).toEqual({ width: 128, height: 128 });
        expect(dominant.b).toBeGreaterThan(200);
        expect(dominant.r).toBeLessThan(50);
    });

    it("should not serve a copy of a rotated photo made before the rotation was applied", async () => {
        const storage = backend.storage();
        const original = await createRotatedOriginal();
        await storage.put(KEY, original);
        const staleKey = getImageKey({ key: KEY });
        await storage.put(staleKey, Buffer.from("stale copy"));

        const container = createContainer(storage, { orientation: 6 });
        const processor = container.resolve(AssetProcessor);
        const asset = createAsset(storage, original.length);
        const request = createRequest({});

        const optimized = await processor.process(request, asset);

        const contents = await optimized.getContents();
        const metadata = await sharp(contents).metadata();
        expect(metadata.autoOrient).toEqual({ width: 400, height: 800 });
    });
});
