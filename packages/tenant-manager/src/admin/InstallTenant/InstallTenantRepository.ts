import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { InstallTenantRepository as RepositoryAbstraction } from "./abstractions.js";
import { InstallTenantGateway } from "./abstractions.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantInstallStorage } from "~/shared/TenantInstallStorage.js";
import type { TenantValues } from "~/shared/Tenant.js";
import { TenantStoragesRepository } from "~/admin/TenantStorages/abstractions.js";

class InstallTenantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: InstallTenantGateway.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface,
        // Registered with the Storage column (`perTenantStorage`).
        private tenantStorages?: TenantStoragesRepository.Interface
    ) {}

    async execute(tenantId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.installTenant(tenantId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const cache = this.cacheProvider.get(TENANT_MODEL_ID);
        const entries = cache.getItems();
        cache.updateItems(item => {
            if (item.entryId !== tenantId) {
                return item;
            }
            const values: CmsContentEntry["values"] = {
                ...item.values,
                status: "enabled",
                isInstalled: true
            };
            if (this.tenantStorages) {
                // What the install wrote to the entry, so the Storage column shows it.
                values.extensions = {
                    ...item.values.extensions,
                    storage: this.installedStorageOf(item, entries)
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
    private installedStorageOf(entry: CmsContentEntry, entries: CmsContentEntry[]): string | null {
        const values = entry.values as TenantValues;
        if (TenantInstallStorage.isPickedOnEntry(values.parent)) {
            return TenantInstallStorage.from(values).toString();
        }
        const creator = entries.find(item => item.entryId === values.parent);
        if (!creator) {
            return values.extensions?.storage ?? null;
        }
        return TenantInstallStorage.from(
            values,
            (creator.values as TenantValues).extensions?.storage
        ).toString();
    }
}

export const InstallTenantRepository = RepositoryAbstraction.createImplementation({
    implementation: InstallTenantRepositoryImpl,
    dependencies: [
        InstallTenantGateway,
        ContentEntriesCacheProvider,
        [TenantStoragesRepository, { optional: true }]
    ]
});
