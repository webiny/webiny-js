import { HttpRouteDefinition } from "@webiny/api-kernel-core";
import { HttpRouteHandler } from "@webiny/api-kernel-core";
import { getHeader } from "@webiny/api-kernel-core";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";
import { FormParams } from "~/api/domain/FormParams.js";
import { StartDeviceAuthorizationUseCase } from "~/api/features/deviceAuthorize/abstractions.js";
import { OAuthIssuer } from "~/api/features/issuer/abstractions.js";
import { inRootTenant } from "~/api/features/shared/inRootTenant.js";
import { noStore, sendJsonError } from "./responses.js";

/** `POST /oauth/device_authorization`: a device without a browser starts a login. */
class DeviceAuthorizationRouteImpl implements HttpRouteHandler.Interface {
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

        const clientRequest = {
            params: form.toRecord(),
            authorization: getHeader(request.headers, "authorization") || undefined
        };
        const result = await inRootTenant(this.tenantScopes, root => {
            return root
                .resolve(StartDeviceAuthorizationUseCase)
                .execute(clientRequest, issuer.value);
        });
        if (result.isFail()) {
            return sendJsonError(response, result.error);
        }

        return noStore(response).json(result.value);
    }
}

export const DeviceAuthorizationRoute = HttpRouteHandler.createImplementation({
    implementation: DeviceAuthorizationRouteImpl,
    dependencies: [TenantScopes, OAuthIssuer]
});

class DeviceAuthorizationRouteDefinitionImpl implements HttpRouteDefinition.Interface {
    readonly name = "oauth-device-authorization";
    readonly method = "POST";
    readonly path = "/oauth/device_authorization";
    readonly handler = DeviceAuthorizationRoute;
}

export const DeviceAuthorizationRouteDefinition = HttpRouteDefinition.createImplementation({
    implementation: DeviceAuthorizationRouteDefinitionImpl,
    dependencies: []
});
