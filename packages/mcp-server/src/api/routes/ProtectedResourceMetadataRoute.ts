import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { PROTECTED_RESOURCE_METADATA_PATH } from "~/api/domain/constants.js";
import { GetProtectedResourceMetadataUseCase } from "~/api/features/protectedResource/abstractions.js";

// The same for everyone, and it changes only with a redeploy.
const CACHE_CONTROL = "public, max-age=300";

class ProtectedResourceMetadataRouteImpl implements HttpRouteHandler.Interface {
    constructor(private getMetadata: GetProtectedResourceMetadataUseCase.Interface) {}

    async handle(request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        const result = await this.getMetadata.execute({
            path: request.path,
            headers: request.headers
        });
        if (result.isFail()) {
            return response.status(500).header("cache-control", "no-store").json({
                error: "server_error",
                error_description: result.error.message
            });
        }
        if (!result.value) {
            return response.status(404).header("cache-control", "no-store").json({
                error: "not_found",
                error_description: "No protected resource is published at this path."
            });
        }

        return response.header("cache-control", CACHE_CONTROL).json(result.value);
    }
}

export const ProtectedResourceMetadataRoute = HttpRouteHandler.createImplementation({
    implementation: ProtectedResourceMetadataRouteImpl,
    dependencies: [GetProtectedResourceMetadataUseCase]
});

class ProtectedResourceMetadataRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "mcp-protected-resource-metadata";
    readonly method = "GET";
    /*
     * RFC 9728 §3.1: the well-known path with the resource's path after it, e.g.
     * `/.well-known/oauth-protected-resource/mcp`, or `.../api/mcp` for an API served under `/api`.
     */
    readonly path = `${PROTECTED_RESOURCE_METADATA_PATH}/*`;
    readonly handler = ProtectedResourceMetadataRoute;
}

export const ProtectedResourceMetadataRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: ProtectedResourceMetadataRouteDefinitionImpl,
    dependencies: []
});
