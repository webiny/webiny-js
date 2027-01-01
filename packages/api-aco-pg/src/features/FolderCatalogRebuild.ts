import { FolderModelProvider } from "@webiny/api-aco/domain/folder/abstractions.js";
import { DerivedTenantData } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CMS_ENTRIES } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { FolderCatalog } from "~/catalog/FolderCatalog.js";

/* A copied tenant's folders are written around the catalog. */
class FolderCatalogRebuildImpl implements DerivedTenantData.Interface {
    public readonly from = CMS_ENTRIES;

    public constructor(
        private readonly catalog: FolderCatalog.Interface,
        private readonly folderModelProvider: FolderModelProvider.Interface
    ) {}

    public async rebuild(): Promise<void> {
        await this.catalog.rebuild(await this.folderModelProvider.get());
    }
}

export const FolderCatalogRebuild = DerivedTenantData.createImplementation({
    implementation: FolderCatalogRebuildImpl,
    dependencies: [FolderCatalog, FolderModelProvider]
});
