import { Result } from "@webiny/feature/api";
import { AuthenticatedIdentity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantIsDisabledError } from "@webiny/api-core/features/tenancy/TenantContext/index.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { RootTenantId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { AccessToken } from "@webiny/oauth/api/index.js";
import { AuthenticateAccessTokenUseCase } from "@webiny/oauth/api/index.js";
import { InvalidAccessTokenError } from "@webiny/oauth/api/index.js";
import { MCP_RESOURCE_PATH } from "~/api/domain/constants.js";
import { McpChallenge } from "~/api/domain/McpChallenge.js";
import { McpUnauthorizedError } from "~/api/domain/errors.js";
import type { McpHttpRequest } from "~/api/domain/McpHttpRequest.js";
import type { McpResource } from "~/api/domain/McpResource.js";
import { McpProtocolServer } from "~/api/features/protocol/abstractions.js";
import { McpResourceLocator } from "~/api/features/resource/abstractions.js";
import { ServeMcpRequestUseCase as UseCaseAbstraction } from "./abstractions.js";

const unauthorized = (resource: McpResource, description: string) => {
    return Result.fail(new McpUnauthorizedError(McpChallenge.invalidToken(resource, description)));
};

/*
 * In the token's tenant scope: the token is checked there, for this resource and tenant, and the
 * tools run there as its user.
 */
async function serveInScope(
    scope: TenantScope.Interface,
    token: string,
    request: McpHttpRequest,
    resource: McpResource
): Promise<Result<Response, UseCaseAbstraction.Error>> {
    const access = await scope.resolve(AuthenticateAccessTokenUseCase).execute({
        token,
        resource: MCP_RESOURCE_PATH
    });
    if (access.isFail()) {
        if (access.error instanceof InvalidAccessTokenError) {
            return unauthorized(resource, access.error.message);
        }
        return Result.fail(access.error);
    }

    const identity = new AuthenticatedIdentity(access.value.identity);
    const response = await scope.resolve(IdentityContext).withIdentity(identity, () => {
        return scope.resolve(McpProtocolServer).handle(request.toWebRequest(resource.toString()));
    });
    return Result.ok(response);
}

class ServeMcpRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private resources: McpResourceLocator.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    async execute(params: UseCaseAbstraction.Params) {
        const located = await this.resources.locate({ headers: params.headers });
        if (located.isFail()) {
            return Result.fail(located.error);
        }

        const resource = located.value;
        const token = params.token;
        if (!token) {
            return Result.fail(new McpUnauthorizedError(McpChallenge.missingToken(resource)));
        }

        // Only to know which tenant to check it in: the check itself verifies it.
        const tenantId = AccessToken.unverifiedTenant(token);
        if (!tenantId) {
            return unauthorized(resource, "This isn't a Webiny access token. Sign in again.");
        }

        const tenant = await this.loadTenant(tenantId);
        if (!tenant) {
            return unauthorized(
                resource,
                `The tenant "${tenantId}" this token is for doesn't exist.`
            );
        }

        try {
            return await this.tenantScopes.withTenant(tenant, scope => {
                return serveInScope(scope, token, params.request, resource);
            });
        } catch (error) {
            if (error instanceof TenantIsDisabledError) {
                return unauthorized(
                    resource,
                    `The tenant "${tenantId}" this token is for is disabled.`
                );
            }
            throw error;
        }
    }

    // Every tenant's record is root's data, so it is read in root's scope, as for any request.
    private loadTenant(id: string): Promise<Tenant | null> {
        return this.tenantScopes.withRootTenant(async root => {
            if (RootTenantId.isRoot(id)) {
                return root.tenant;
            }
            const result = await root.resolve(GetTenantByIdUseCase).execute(id);
            if (result.isOk()) {
                return result.value;
            }
            // Not knowing the tenant is the token's problem; failing to read it is the server's.
            if (result.error.type === "UNKNOWN") {
                throw result.error.cause;
            }
            return null;
        });
    }
}

export const ServeMcpRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: ServeMcpRequestUseCaseImpl,
    dependencies: [McpResourceLocator, TenantScopes]
});
