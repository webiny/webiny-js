import { Result } from "@webiny/feature/api";
import type { Identity } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { AuthenticateGrantUseCase } from "@webiny/oauth/api/index.js";
import type { McpConnection } from "~/api/domain/McpConnection.js";
import { McpCallScope as Abstraction } from "./abstractions.js";

class TenantMcpCallScopeImpl implements Abstraction.Interface {
    constructor(private tenantScopes: TenantScopes.Interface) {}

    run<T>(
        connection: McpConnection,
        tenant: Tenant,
        cb: (scope: TenantScope.Interface) => Promise<T>
    ): Promise<Result<T, Abstraction.Error>> {
        return this.tenantScopes.withTenant(tenant, async scope => {
            const identity = await this.admit(scope, connection);
            if (identity.isFail()) {
                return Result.fail(identity.error);
            }

            const value = await scope.resolve(IdentityContext).withIdentity(identity.value, () => {
                return cb(scope);
            });
            return Result.ok(value);
        });
    }

    /*
     * A scope that let the grant in earlier in the request (the protocol's, when a tool call runs in
     * the same tenant) lets it in again as the same identity object, so the user's permissions,
     * cached per identity object, aren't loaded again.
     */
    private async admit(
        scope: TenantScope.Interface,
        connection: McpConnection
    ): Promise<Result<Identity, Abstraction.Error>> {
        const admitted = connection.admittedIn(scope);
        if (admitted) {
            return Result.ok(admitted);
        }

        const access = await scope.resolve(AuthenticateGrantUseCase).execute(connection.grant);
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        connection.admit(scope, access.value.authenticatedIdentity);
        return Result.ok(access.value.authenticatedIdentity);
    }
}

export const TenantMcpCallScope = Abstraction.createImplementation({
    implementation: TenantMcpCallScopeImpl,
    dependencies: [TenantScopes]
});
