import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    InstallTenantRepository as RepositoryAbstraction,
    InstallTenantGateway
} from "./abstractions.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import type { CmsContentEntry } from "@webiny/app-headless-cms/types.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantInstallStorage } from "~/shared/TenantInstallStorage.js";
import type { TenantValues } from "~/shared/Tenant.js";

class InstallTenantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: InstallTenantGateway.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface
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
            const storage = this.installedStorageOf(item, entries);
            if (storage) {
                // What the install wrote to the entry, so the Storage column shows it.
                values.extensions = { ...item.values.extensions, storage: storage.toString() };
            }
            return { ...item, values };
        });

        return Result.ok();
    }

    /**
     * The storage the install put the tenant on (see `TenantInstallStorage`). `null` when the list
     * can't tell, or the deploy has one storage and the entries name none: the entry keeps its
     * value until the list loads again.
     */
    private installedStorageOf(
        entry: CmsContentEntry,
        entries: CmsContentEntry[]
    ): TenantInstallStorage | null {
        const values = entry.values as TenantValues;
        const creator = entries.find(item => item.entryId === values.parent);
        const creatorValues = creator?.values as TenantValues | undefined;
        return TenantInstallStorage.from(values, {
            creatorStorage: creatorValues?.extensions?.storage
        });
    }
}

export const InstallTenantRepository = RepositoryAbstraction.createImplementation({
    implementation: InstallTenantRepositoryImpl,
    dependencies: [InstallTenantGateway, ContentEntriesCacheProvider]
});
