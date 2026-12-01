import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";
import { TenantContext, TenantPath } from "@webiny/api-core/exports/api/tenancy.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { GetTenantByIdUseCase } from "@webiny/api-core/features/tenancy/GetTenantById/index.js";
import { TenantAccess as Abstraction } from "./abstractions.js";
import { TenantNotChildError, TenantNotFoundError } from "../../domain/errors.js";
import type { Tenant } from "~/shared/Tenant.js";

class TenantAccess implements Abstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tenantContext: TenantContext.Interface,
        private getTenantById: GetTenantByIdUseCase.Interface
    ) {}

    async canCreate() {
        if (!(await this.identityContext.getPermission("tm.tenant"))) {
            return Result.fail(new NotAuthorizedError());
        }
        return Result.ok();
    }

    async canManage(tenantId: string) {
        const canCreate = await this.canCreate();
        if (canCreate.isFail()) {
            return canCreate;
        }

        const tenantResult = await this.getTenantById.execute(tenantId);
        if (tenantResult.isFail()) {
            return Result.fail(new TenantNotFoundError(tenantId));
        }

        /* Only a tenant below the current one. This also rules out root and the current tenant. */
        if (!TenantPath.fromStored(tenantResult.value).isDescendantOf(this.currentPath())) {
            return Result.fail(new TenantNotChildError(tenantId));
        }

        return Result.ok();
    }

    async canManageEntry(entry: Tenant) {
        const installed = await this.getTenantById.execute(entry.id);
        if (installed.isOk()) {
            return this.canManage(entry.id);
        }

        const canCreate = await this.canCreate();
        if (canCreate.isFail()) {
            return canCreate;
        }

        const parent = entry.parent;
        if (parent === this.tenantContext.getTenant().id) {
            return Result.ok();
        }
        if (parent && (await this.canManage(parent)).isOk()) {
            return Result.ok();
        }

        return Result.fail(new TenantNotFoundError(entry.id));
    }

    private currentPath() {
        return TenantPath.fromStored(this.tenantContext.getTenant());
    }
}

export default Abstraction.createImplementation({
    implementation: TenantAccess,
    dependencies: [IdentityContext, TenantContext, GetTenantByIdUseCase]
});
