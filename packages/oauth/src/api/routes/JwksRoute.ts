import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { SIGNING_KEYS_MAX_AGE } from "~/api/domain/constants.js";
import { GetJwksUseCase } from "~/api/features/jwks/abstractions.js";

// A verifier that meets an unknown `kid` should fetch the set again anyway.
const CACHE_CONTROL = `public, max-age=${SIGNING_KEYS_MAX_AGE}`;

class JwksRouteImpl implements HttpRouteHandler.Interface {
    constructor(private getJwks: GetJwksUseCase.Interface) {}

    async handle(_request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        const result = await this.getJwks.execute();
        if (result.isFail()) {
            return response.status(500).header("cache-control", "no-store").json({
                error: "server_error",
                error_description: result.error.message
            });
        }

        return response
            .header("cache-control", CACHE_CONTROL)
            .type("application/jwk-set+json")
            .json(result.value);
    }
}

export const JwksRoute = HttpRouteHandler.createImplementation({
    implementation: JwksRouteImpl,
    dependencies: [GetJwksUseCase]
});

class JwksRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "oauth-jwks";
    readonly method = "GET";
    readonly path = "/oauth/jwks";
    readonly handler = JwksRoute;
}

export const JwksRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: JwksRouteDefinitionImpl,
    dependencies: []
});
