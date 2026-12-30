import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { ResponseHeaders } from "@webiny/handler";
import { Logger, NullLogger } from "@webiny/api-core/features/logger/index.js";
import { Asset } from "~/delivery/AssetDelivery/Asset.js";
import { AssetReply } from "~/delivery/AssetDelivery/abstractions/AssetReply.js";
import { FilesAssetRequestResolver } from "~/features/assetDelivery/FilesAssetRequestResolver.js";
import { ImageAssetType } from "~/features/assetDelivery/assetTypes/image/ImageAssetType.js";
import { ImageAssetTypeHandler } from "~/features/assetDelivery/assetTypes/image/ImageAssetTypeHandler.js";
import { TransformationAssetProcessor } from "~/features/assetDelivery/transformation/TransformationAssetProcessor.js";

const PATH = "/files/6abf7a4ba0bdfd0002220a72/photo.jpg";

const failingHandler: ImageAssetTypeHandler.Interface = {
    handle: async () => {
        throw new Error("Out of memory.");
    }
};

const passThroughHandler: ImageAssetTypeHandler.Interface = {
    handle: async (_, asset) => asset.clone()
};

const deliver = async (
    handler: ImageAssetTypeHandler.Interface,
    query: Record<string, string>,
    strategyHeaders: Record<string, string>
) => {
    const container = new Container();
    container.registerInstance(Logger, new NullLogger());
    container.register(ImageAssetType);
    container.registerInstance(ImageAssetTypeHandler, handler);

    const asset = new Asset({
        id: "6abf7a4ba0bdfd0002220a72",
        tenant: "root",
        key: "tenants/root/files/6abf7a4ba0bdfd0002220a72/photo.jpg",
        size: 5,
        contentType: "image/jpeg"
    });
    asset.setOutputStrategy({
        output: async () => {
            return new AssetReply({ code: 200, headers: ResponseHeaders.create(strategyHeaders) });
        }
    });

    const request = await new FilesAssetRequestResolver().resolve({
        url: PATH,
        params: { "*": PATH },
        query,
        headers: { accept: "image/avif" }
    });
    if (!request) {
        throw new Error("The request was not resolved.");
    }

    const processed = await new TransformationAssetProcessor(container).process(request, asset);
    const reply = await processed.output();
    return reply.getHeaders().getHeaders();
};

describe("headers of a transformed asset", () => {
    it("should add Accept to the Vary values the output strategy set", async () => {
        const headers = await deliver(
            passThroughHandler,
            { format: "auto" },
            { vary: "Accept-Encoding" }
        );

        expect(headers.vary).toBe("accept-encoding, accept");
    });

    it.each([
        ["public, max-age=31536000", "public, max-age=60"],
        ["public, max-age=31536000, s-maxage=31536000, immutable", "public, max-age=60"],
        ["private, no-store", "private, no-store, max-age=60"],
        ["public, max-age=10", "public, max-age=10"]
    ])("should shorten the cache of an untransformed original: %s", async (original, expected) => {
        const headers = await deliver(
            failingHandler,
            { width: "300" },
            { "cache-control": original }
        );

        expect(headers["cache-control"]).toBe(expected);
    });
});
