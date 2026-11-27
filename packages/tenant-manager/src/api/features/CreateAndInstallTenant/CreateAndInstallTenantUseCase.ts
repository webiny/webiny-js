import { Result } from "@webiny/feature/api";
import { EntryId } from "@webiny/api-headless-cms/domain/contentEntry/EntryId.js";
import { Tenant } from "~/shared/Tenant.js";
import {
    TenantCreationError,
    TenantInstallationError,
    TenantUpdateError
} from "../../domain/errors.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { UpdateTenantUseCase } from "../UpdateTenant/abstractions.js";
import { CreateAndInstallTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import * as Tenancy from "@webiny/api-core/exports/api/tenancy.js";
import { TenantAccess } from "~/api/features/TenantAccess/abstractions.js";
import { IdentityContext } from "@webiny/api-core/exports/api/security.js";

class CreateAndInstallTenantUseCase implements UseCaseAbstraction.Interface {
    constructor(
        private tenantAccess: TenantAccess.Interface,
        private tenantContext: Tenancy.TenantContext.Interface,
        // Tenant manager deps
        private getTenantByIdUseCase: GetTenantByIdUseCase.Interface,
        private updateTenantUseCase: UpdateTenantUseCase.Interface,
        // Core tenancy deps
        private coreGetTenantById: Tenancy.GetTenantByIdUseCase.Interface,
        private coreCreateTenant: Tenancy.CreateTenantUseCase.Interface,
        private coreUpdateTenant: Tenancy.UpdateTenantUseCase.Interface,
        private coreDeleteTenant: Tenancy.DeleteTenantUseCase.Interface,
        private coreInstallTenant: Tenancy.InstallTenantUseCase.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async execute(tenantId: string): Promise<Result<Tenant, UseCaseAbstraction.Error>> {
        // Authorization checks
        const access = await this.tenantAccess.canCreate();
        if (access.isFail()) {
            return Result.fail(access.error);
        }

        const entryId = EntryId.from(tenantId);

        // Get tenant details
        const tenantResult = await this.getTenantByIdUseCase.execute(entryId.id);
        if (tenantResult.isFail()) {
            return Result.fail(tenantResult.error);
        }
        const tenant = tenantResult.value;

        const existingTenantResult = await this.coreGetTenantById.execute(tenant.id);

        // If core tenant already exists with this same ID, we mark the Tenant Manager tenant installed.
        if (existingTenantResult.isOk()) {
            // Only a tenant below the current one may be taken over.
            const canManage = await this.tenantAccess.canManage(tenant.id);
            if (canManage.isFail()) {
                return Result.fail(canManage.error);
            }

            // Update the core tenant, and set it to `active`
            await this.coreUpdateTenant.execute(tenant.id, {
                name: tenant.values.name,
                description: tenant.values.description,
                status: "enabled"
            });

            // Mark tenant installed, and exit early.
            return this.markTenantInstalled(tenant);
        }

        /*
         * Every entry is in root's CMS, so the entry alone doesn't say who may install it: its
         * parent must be the current tenant or a tenant below it.
         */
        const canManageEntry = await this.tenantAccess.canManageEntry(tenant);
        if (canManageEntry.isFail()) {
            return Result.fail(canManageEntry.error);
        }

        // Create tenant
        const createTenantResult = await this.coreCreateTenant.execute({
            id: entryId.id,
            name: tenant.values.name,
            // The tenant that created the entry, which isn't the current one when root installs a
            // tenant that a sub-tenant created.
            parent: tenant.parent ?? this.tenantContext.getTenant().id,
            description: tenant.values.description,
            tags: []
        });

        if (createTenantResult.isFail()) {
            return Result.fail(new TenantCreationError(createTenantResult.error));
        }
        const createdTenant = createTenantResult.value;

        // Install tenant
        /**
         * The caller was authorized above. Installers set up system data (e.g. the "Full Access"
         * role), which the caller's own permissions may not cover (they may only grant what they
         * hold), so they run without authorization, like the system installation does.
         */
        const installResult = await this.identityContext.withoutAuthorization(() => {
            return this.coreInstallTenant.execute({
                tenant: createdTenant,
                installationInput: []
            });
        });

        if (installResult.isFail()) {
            // Delete tenant if installation failed.
            await this.coreDeleteTenant.execute(createdTenant.id);

            return Result.fail(new TenantInstallationError(installResult.error));
        }

        return this.markTenantInstalled(tenant);
    }

    private async markTenantInstalled(tenant: Tenant) {
        // Update tenant entry to mark as installed
        const updateResult = await this.updateTenantUseCase.execute(tenant.id, {
            status: "enabled",
            isInstalled: true
        });

        if (updateResult.isFail()) {
            return Result.fail(new TenantUpdateError(updateResult.error));
        }

        // Return updated tenant
        return Result.ok(updateResult.value);
    }
}

export default UseCaseAbstraction.createImplementation({
    implementation: CreateAndInstallTenantUseCase,
    dependencies: [
        TenantAccess,
        Tenancy.TenantContext,
        GetTenantByIdUseCase,
        UpdateTenantUseCase,
        Tenancy.GetTenantByIdUseCase,
        Tenancy.CreateTenantUseCase,
        Tenancy.UpdateTenantUseCase,
        Tenancy.DeleteTenantUseCase,
        Tenancy.InstallTenantUseCase,
        IdentityContext
    ]
});
