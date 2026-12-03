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
import { ImageAssetTypeHandler } from "@webiny/api-file-manager/features/assetDelivery/assetTypes/image/index.js";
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
    container.registerInstance(ObjectStorage, storage);
    container.registerInstance(Logger, makeLogger());
    container.registerInstance(IdentityContext, {
        withoutAuthorization: (cb: () => unknown) => cb()
    } as unknown as IdentityContext.Interface);
    // A file without stored metadata, so there is no saved crop to apply.
    container.registerInstance(GetFileUseCase, {
        execute: async () => ({ isFail: () => true })
    } as unknown as GetFileUseCase.Interface);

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

describe.each(storageBackends)("image resizing: $name", backend => {
    beforeEach(async () => {
        await backend.setup();
    });

    afterEach(async () => {
        await backend.cleanup();
    });

    it("should resize an image asked for with a width", async () => {
        const storage = backend.storage();
        const original = await sharp({
            create: { width: 1000, height: 500, channels: 3, background: "#3574f0" }
        })
            .png()
            .toBuffer();
        await storage.put(KEY, original);

        const container = createContainer(storage);
        const handler = container.resolve(ImageAssetTypeHandler);
        const asset = createAsset(storage, original.length);

        const resized = await handler.handle(createRequest({ width: "128" }), asset);

        const metadata = await sharp(await resized.getContents()).metadata();
        expect(metadata.width).toBe(128);
        expect(metadata.height).toBe(64);
    });

    it("should serve the second request for the same width from the stored copy", async () => {
        const storage = backend.storage();
        const original = await sharp({
            create: { width: 1000, height: 500, channels: 3, background: "#3574f0" }
        })
            .png()
            .toBuffer();
        await storage.put(KEY, original);

        const container = createContainer(storage);
        const handler = container.resolve(ImageAssetTypeHandler);

        const first = await handler.handle(
            createRequest({ width: "128" }),
            createAsset(storage, original.length)
        );
        const firstContents = await first.getContents();

        // The original is gone, so only a stored resized copy can answer.
        await storage.delete(KEY);

        const second = await handler.handle(
            createRequest({ width: "128" }),
            createAsset(storage, original.length)
        );

        expect((await second.getContents()).equals(firstContents)).toBe(true);
    });
});
