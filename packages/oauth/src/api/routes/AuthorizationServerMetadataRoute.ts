import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { GetAuthorizationServerMetadataUseCase } from "~/api/features/metadata/abstractions.js";

// The same for everyone, and it changes only with a redeploy.
const CACHE_CONTROL = "public, max-age=300";

class AuthorizationServerMetadataRouteImpl implements HttpRouteHandler.Interface {
    constructor(private getMetadata: GetAuthorizationServerMetadataUseCase.Interface) {}

    async handle(request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        const result = await this.getMetadata.execute({ headers: request.headers });
        if (result.isFail()) {
            return response.status(500).header("cache-control", "no-store").json({
                error: "server_error",
                error_description: result.error.message
            });
        }

        return response.header("cache-control", CACHE_CONTROL).json(result.value);
    }
}

export const AuthorizationServerMetadataRoute = HttpRouteHandler.createImplementation({
    implementation: AuthorizationServerMetadataRouteImpl,
    dependencies: [GetAuthorizationServerMetadataUseCase]
});

class AuthorizationServerMetadataRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "oauth-authorization-server-metadata";
    readonly method = "GET";
    /*
     * Matches `/.well-known/oauth-authorization-server` itself, and with the issuer's path appended
     * (RFC 8414 §3.1): an API served under `/api` is asked at
     * `/.well-known/oauth-authorization-server/api`.
     */
    readonly path = "/.well-known/oauth-authorization-server/*";
    readonly handler = AuthorizationServerMetadataRoute;
}

export const AuthorizationServerMetadataRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: AuthorizationServerMetadataRouteDefinitionImpl,
    dependencies: []
});
