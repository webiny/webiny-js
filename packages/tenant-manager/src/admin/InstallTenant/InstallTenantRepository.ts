import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    InstallTenantRepository as RepositoryAbstraction,
    InstallTenantGateway
} from "./abstractions.js";
import { RootTenantId } from "@webiny/api-core/features/tenancy/TenantStorages/RootTenantId.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import { FeatureFlagsService } from "@webiny/app-admin/features/featureFlags/abstractions.js";
import { TenantContext } from "@webiny/app-admin/features/tenancy/abstractions.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import { PER_TENANT_STORAGE_FLAG, TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantInstallStorage } from "~/shared/TenantInstallStorage.js";
import type { TenantValues } from "~/shared/Tenant.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";

class InstallTenantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: InstallTenantGateway.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        private tenantStorages: TenantStoragesRepository.Interface,
        private featureFlags: FeatureFlagsService.Interface,
        private tenantContext: TenantContext.Interface
    ) {}

    async execute(tenantId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.installTenant(tenantId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const cache = this.cacheProvider.get(TENANT_MODEL_ID);
        const entries = cache.getItems();
        const installed = entries.find(item => item.entryId === tenantId);
        // Without `perTenantStorage` there's no Storage column, and the entry's storage is left alone.
        const showsStorage = this.featureFlags.getFlags().isEnabled(PER_TENANT_STORAGE_FLAG);
        const storage =
            showsStorage && installed ? await this.installedStorageOf(installed, entries) : null;
        cache.updateItems(item => {
            if (item.entryId !== tenantId) {
                return item;
            }
            const values: CmsContentEntry["values"] = {
                ...item.values,
                status: "enabled",
                isInstalled: true
            };
            if (showsStorage) {
                // What the install wrote to the entry, so the Storage column shows it.
                values.extensions = {
                    ...item.values.extensions,
                    storage
                };
            }
            return { ...item, values };
        });

        return Result.ok();
    }

    /**
     * The storage the install put the tenant on (see `TenantInstallStorage`). When its creator isn't
     * in the list, the entry keeps its value until the list loads again.
     */
    private async installedStorageOf(
        entry: CmsContentEntry,
        entries: CmsContentEntry[]
    ): Promise<string | null> {
        const values = entry.values as TenantValues;
        const creator = entries.find(item => item.entryId === values.parent);
        if (!creator && !TenantInstallStorage.isPickedOnEntry(values.parent)) {
            return values.extensions?.storage ?? null;
        }
        const creatorStorage = (creator?.values as TenantValues | undefined)?.extensions?.storage;
        const storage = TenantInstallStorage.from(values, {
            creatorStorage,
            defaultStorage: await this.defaultStorage()
        });
        return storage?.toString() ?? null;
    }

    /*
     * Loaded once, with the Storage column; `null` when that failed, or outside root, where
     * `listStorages` always answers with an error.
     */
    private async defaultStorage(): Promise<TenantStorageId | null> {
        if (!RootTenantId.isRoot(this.tenantContext.getCurrentTenant())) {
            return null;
        }
        const loaded = await this.tenantStorages.load();
        if (loaded.isFail()) {
            return null;
        }
        return TenantStorageId.parse(loaded.value.storages.find(storage => storage.isDefault)?.id);
    }
}

export const InstallTenantRepository = RepositoryAbstraction.createImplementation({
    implementation: InstallTenantRepositoryImpl,
    dependencies: [
        InstallTenantGateway,
        ContentEntriesCacheProvider,
        TenantStoragesRepository,
        FeatureFlagsService,
        TenantContext
    ]
});
