import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { RootTenantCms as Abstraction } from "./abstractions.js";

class RootTenantCms implements Abstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantScopes: TenantScopes.Interface
    ) {}

    run<T>(cb: (scope: Abstraction.Scope) => Promise<T>): Promise<T> {
        /* Root's scope takes over the caller's identity and whether authorization is on. */
        return this.identityContext.withoutAuthorization(() => {
            return this.tenantScopes.withRootTenant(cb);
        });
    }
}

export default Abstraction.createImplementation({
    implementation: RootTenantCms,
    dependencies: [IdentityContext, TenantScopes]
});
