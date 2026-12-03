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

const createContainer = (storage: ObjectStorage.Interface) => {
    const container = new Container();
    const logger = makeLogger();
    const identityContext = {
        withoutAuthorization: (cb: () => unknown) => cb()
    } as unknown as IdentityContext.Interface;
    // A file without stored metadata, so there is no saved crop to apply.
    const getFile = {
        execute: async () => ({ isFail: () => true })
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
});
