import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { getHeader } from "@webiny/api-kernel-core";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { FormParams } from "~/api/domain/FormParams.js";
import { OAuthIssuer } from "~/api/features/issuer/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { ExchangeTokenUseCase } from "~/api/features/tokens/abstractions.js";
import { noStore, sendJsonError } from "./responses.js";

/** `POST /oauth/token`: codes, refresh tokens and device codes exchanged for tokens. */
class TokenRouteImpl implements HttpRouteHandler.Interface {
    constructor(
        private tenantScopes: TenantScopes.Interface,
        private issuer: OAuthIssuer.Interface
    ) {}

    async handle(request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        const form = FormParams.parse(request.body);
        const repeated = form.repeated();
        if (repeated.length > 0) {
            return sendJsonError(
                response,
                OAuthProtocolError.invalidRequest(`Repeated parameter "${repeated[0]}".`)
            );
        }

        const issuer = await this.issuer.get({ headers: request.headers });
        if (issuer.isFail()) {
            return sendJsonError(response, issuer.error);
        }

        const tokenRequest = {
            params: form.toRecord(),
            authorization: getHeader(request.headers, "authorization") || undefined
        };
        const result = await inRootTenant(this.tenantScopes, root => {
            return root.resolve(ExchangeTokenUseCase).execute(tokenRequest, issuer.value);
        });
        if (result.isFail()) {
            return sendJsonError(response, result.error);
        }

        return noStore(response).json(result.value);
    }
}

export const TokenRoute = HttpRouteHandler.createImplementation({
    implementation: TokenRouteImpl,
    dependencies: [TenantScopes, OAuthIssuer]
});

class TokenRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "oauth-token";
    readonly method = "POST";
    readonly path = "/oauth/token";
    readonly handler = TokenRoute;
}

export const TokenRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: TokenRouteDefinitionImpl,
    dependencies: []
});
