import type { Request } from "@webiny/handler/types.js";
import type { AssetRequest } from "~/delivery/AssetDelivery/AssetRequest.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { AssetRequestResolver } from "./abstractions.js";

/**
 * Temporary user uploads (`tmp/`) are read only by the server, by key. A URL to one resolves to
 * nothing, so it answers 404, through `/files/` and `/private/` alike. Registered after every
 * other request resolver decorator, so it sees the key each of them resolved.
 */
class TemporaryUploadsAssetRequestResolver implements AssetRequestResolver.Interface {
    constructor(private readonly resolver: AssetRequestResolver.Interface) {}

    async resolve(request: Request): Promise<AssetRequest | undefined> {
        const resolved = await this.resolver.resolve(request);
        if (resolved && UserUploadFolder.isTemporaryKey(resolved.getKey())) {
            return undefined;
        }
        return resolved;
    }
}

export const TemporaryUploadsAssetRequestResolverDecorator = AssetRequestResolver.createDecorator({
    decorator: TemporaryUploadsAssetRequestResolver,
    dependencies: []
});
