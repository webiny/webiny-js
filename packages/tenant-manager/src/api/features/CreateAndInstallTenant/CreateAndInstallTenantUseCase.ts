import { Result } from "@webiny/feature/api";
import { EntryId } from "@webiny/api-headless-cms/domain/contentEntry/EntryId.js";
import { Tenant } from "~/shared/Tenant.js";
import { TenantInstallStorage } from "~/shared/TenantInstallStorage.js";
import { TenantStorageChoice } from "~/shared/TenantStorageChoice.js";
import {
    TenantCreationError,
    TenantInstallationError,
    TenantStorageNotAvailableError,
    TenantStorageNotSelectedError,
    TenantUpdateError
} from "../../domain/errors.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { UpdateTenantUseCase, type UpdateTenantInput } from "../UpdateTenant/abstractions.js";
import { CreateAndInstallTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import * as Tenancy from "@webiny/api-core/exports/api/tenancy.js";
import { ParentTenantNotFoundError } from "@webiny/api-core/features/tenancy/CreateTenant/errors.js";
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
        private tenantStorages: Tenancy.TenantStorages.Interface,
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

            // Mark tenant installed, and exit early. The tenant stays on its storage.
            return this.markTenantInstalled(
                tenant,
                this.tenantStorages.forTenant(existingTenantResult.value)
            );
        }

        /*
         * Every entry is in root's CMS, so the entry alone doesn't say who may install it: its
         * parent must be the current tenant or a tenant below it.
         */
        const canManageEntry = await this.tenantAccess.canManageEntry(tenant);
        if (canManageEntry.isFail()) {
            return Result.fail(canManageEntry.error);
        }

        // The tenant that created the entry, which isn't the current one when root installs a
        // tenant that a sub-tenant created.
        const parent = tenant.parent ?? this.tenantContext.getTenant().id;

        // The storage is checked before anything is created.
        const storageResult = await this.storageFor(tenant, parent);
        if (storageResult.isFail()) {
            return Result.fail(storageResult.error);
        }
        const storage = storageResult.value;

        // Create tenant. Its storage is in its record before any installer runs: the installers run
        // in the new tenant's scope, which runs on the storage its record names.
        const createTenantResult = await this.coreCreateTenant.execute({
            id: entryId.id,
            name: tenant.values.name,
            parent,
            description: tenant.values.description,
            tags: [],
            settings: { storage: storage.toString() }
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

        return this.markTenantInstalled(tenant, storage);
    }

    /**
     * The storage a new tenant goes on (see `TenantInstallStorage`). It must be picked when there is
     * a choice, declared, and not retired.
     */
    private async storageFor(
        tenant: Tenant,
        parent: string
    ): Promise<
        Result<
            Tenancy.TenantStorageId,
            TenantStorageNotAvailableError | TenantStorageNotSelectedError | TenantCreationError
        >
    > {
        let creatorStorage: string | undefined;
        if (!TenantInstallStorage.isPickedOnEntry(parent)) {
            const creator = await this.coreGetTenantById.execute(parent);
            if (creator.isFail()) {
                const notFound = new ParentTenantNotFoundError(tenant.id, parent);
                return Result.fail(new TenantCreationError(notFound));
            }
            creatorStorage = this.tenantStorages.forTenant(creator.value).toString();
        }
        const onlyStorage = this.storageChoice().getOnlyStorage();
        const installStorage = TenantInstallStorage.from(
            { ...tenant.values, parent },
            { creatorStorage, onlyStorage }
        );
        if (!installStorage) {
            return Result.fail(new TenantStorageNotSelectedError(tenant.id));
        }
        const storage = installStorage.toStorageId();

        const declared = this.tenantStorages.get(storage.toString());
        if (!declared) {
            return Result.fail(
                new TenantStorageNotAvailableError(storage.toString(), "notConfigured")
            );
        }
        if (declared.retired) {
            return Result.fail(new TenantStorageNotAvailableError(storage.toString(), "retired"));
        }
        return Result.ok(storage);
    }

    private async markTenantInstalled(tenant: Tenant, storage: Tenancy.TenantStorageId) {
        // Update tenant entry to mark as installed. When there is a choice of storages, the entry
        // also shows the one the tenant was installed on.
        const input: UpdateTenantInput = { status: "enabled", isInstalled: true };
        if (this.storageChoice().isNeeded()) {
            input.extensions = { ...tenant.values.extensions, storage: storage.toString() };
        }
        const updateResult = await this.updateTenantUseCase.execute(tenant.id, input);

        if (updateResult.isFail()) {
            return Result.fail(new TenantUpdateError(updateResult.error));
        }

        // Return updated tenant
        return Result.ok(updateResult.value);
    }

    private storageChoice(): TenantStorageChoice {
        return TenantStorageChoice.among(this.tenantStorages.list());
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
        Tenancy.TenantStorages,
        IdentityContext
    ]
});
