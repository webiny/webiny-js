import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { getHeader } from "@webiny/api-kernel-core";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { FormParams } from "~/api/domain/FormParams.js";
import { RevokeTokenUseCase } from "~/api/features/revocation/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { noStore, sendJsonError } from "./responses.js";

/** `POST /oauth/revoke` (RFC 7009): the client logs out, and its grant ends. */
class RevokeRouteImpl implements HttpRouteHandler.Interface {
    constructor(private tenantScopes: TenantScopes.Interface) {}

    async handle(request: HttpRouteHandler.Request, response: HttpRouteHandler.Response) {
        const form = FormParams.parse(request.body);
        const repeated = form.repeated();
        if (repeated.length > 0) {
            return sendJsonError(
                response,
                OAuthProtocolError.invalidRequest(`Repeated parameter "${repeated[0]}".`)
            );
        }

        const revokeRequest = {
            params: form.toRecord(),
            authorization: getHeader(request.headers, "authorization") || undefined
        };
        const result = await inRootTenant(this.tenantScopes, root => {
            return root.resolve(RevokeTokenUseCase).execute(revokeRequest);
        });
        if (result.isFail()) {
            return sendJsonError(response, result.error);
        }

        // RFC 7009 §2.2: 200 with no body, whether or not there was anything to revoke.
        return noStore(response).status(200).end();
    }
}

export const RevokeRoute = HttpRouteHandler.createImplementation({
    implementation: RevokeRouteImpl,
    dependencies: [TenantScopes]
});

class RevokeRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "oauth-revoke";
    readonly method = "POST";
    readonly path = "/oauth/revoke";
    readonly handler = RevokeRoute;
}

export const RevokeRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: RevokeRouteDefinitionImpl,
    dependencies: []
});
