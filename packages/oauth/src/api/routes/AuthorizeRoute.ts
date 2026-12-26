import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { StartAuthorizationUseCase } from "~/api/features/authorize/abstractions.js";
import { OAuthIssuer } from "~/api/features/issuer/abstractions.js";
import { noStore, sendErrorPage } from "./responses.js";

/** `GET /oauth/authorize`: the browser arrives from the client and leaves for Admin's consent screen. */
class AuthorizeRouteImpl implements HttpRouteHandler.Interface {
    constructor(
        private issuer: OAuthIssuer.Interface,
        private startAuthorization: StartAuthorizationUseCase.Interface
    ) {}

    async handle(request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        const issuer = await this.issuer.get({ headers: request.headers });
        if (issuer.isFail()) {
            return sendErrorPage(response, issuer.error);
        }

        const query = request.query ?? {};
        const result = await this.startAuthorization.execute(query, issuer.value);
        if (result.isFail()) {
            return sendErrorPage(response, result.error);
        }

        return noStore(response).redirect(result.value.location, 302);
    }
}

export const AuthorizeRoute = HttpRouteHandler.createImplementation({
    implementation: AuthorizeRouteImpl,
    dependencies: [OAuthIssuer, StartAuthorizationUseCase]
});

class AuthorizeRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "oauth-authorize";
    readonly method = "GET";
    readonly path = "/oauth/authorize";
    readonly handler = AuthorizeRoute;
}

export const AuthorizeRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: AuthorizeRouteDefinitionImpl,
    dependencies: []
});
