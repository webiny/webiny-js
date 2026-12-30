import type { Request } from "@webiny/handler/types.js";
import { getHeader } from "@webiny/api-kernel-core";
import { AssetRequest } from "~/delivery/AssetDelivery/AssetRequest.js";
import { AssetRequestResolver, type IAssetRequestResolver } from "../abstractions.js";

export class PrivateFileAssetRequestResolver implements IAssetRequestResolver {
    private readonly resolver: IAssetRequestResolver;

    constructor(resolver: IAssetRequestResolver) {
        this.resolver = resolver;
    }

    async resolve(request: Request): Promise<AssetRequest | undefined> {
        if (!request.url?.startsWith("/private/")) {
            return this.resolver.resolve(request);
        }

        const params = (request.params ?? {}) as Record<string, any>;
        const query = (request.query ?? {}) as Record<string, any>;

        const path = params["*"];

        return new AssetRequest({
            key: decodeURI(path).replace("/private/", ""),
            context: {
                url: request.url ?? "",
                accept: getHeader(request.headers, "accept") || undefined,
                private: true
            },
            options: {
                ...query,
                // A presence flag, as in `FilesAssetRequestResolver`: a bare `?original` is "".
                original: "original" in query,
                width: query.width ? parseInt(query.width) : undefined
            }
        });
    }
}

export const PrivateFileAssetRequestResolverDecorator = AssetRequestResolver.createDecorator({
    decorator: PrivateFileAssetRequestResolver,
    dependencies: []
});
