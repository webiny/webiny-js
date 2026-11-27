import { Result } from "@webiny/feature/api";
import { TenantPath } from "@webiny/api-core/exports/api/tenancy.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import { ListTenantsRepository as RepositoryAbstraction } from "./abstractions.js";
import { RootTenantCms } from "../RootTenantCms/abstractions.js";
import { TenantModelNotFoundError, TenantPersistenceError } from "../../domain/errors.js";
import { Tenant, type TenantValues } from "~/shared/Tenant.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

/** Every tenant's entry is in root's CMS, whichever tenant created it. */
class ListTenantsRepository implements RepositoryAbstraction.Interface {
    constructor(private rootTenantCms: RootTenantCms.Interface) {}

    async list(params: RepositoryAbstraction.Params) {
        const { parent, descendants, limit, after } = params;
        try {
            return await this.rootTenantCms.run(async scope => {
                const modelResult = await scope.resolve(GetModelUseCase).execute(TENANT_MODEL_ID);
                if (modelResult.isFail()) {
                    return Result.fail(new TenantModelNotFoundError());
                }

                const page = await scope
                    .resolve(ListLatestEntriesUseCase)
                    .execute<TenantValues>(modelResult.value, {
                        where: this.whereBelow(parent.id, parent.path, descendants),
                        sort: ["createdOn_ASC"],
                        limit,
                        after
                    });
                if (page.isFail()) {
                    return Result.fail(new TenantPersistenceError(page.error));
                }

                const tenants = page.value.entries
                    .map(entry => Tenant.from({ id: entry.entryId, values: entry.values }))
                    /*
                     * Storage may match a path prefix ignoring case (`root/a/x` for `root/A`):
                     * keep only the real descendants. A page can come back short; the cursor
                     * still leads to the next one.
                     */
                    .filter(tenant => !descendants || this.isBelow(tenant, parent.path));

                const { hasMoreItems, cursor } = page.value.meta;
                return Result.ok({
                    tenants,
                    meta: { hasMoreItems, cursor: hasMoreItems ? cursor : null }
                });
            });
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }

    /**
     * Every entry lives in root's CMS, so all of them are below root. Below any other tenant, its
     * descendants are found by their path, its children by their parent. Entries created before
     * parents were recorded have neither: they're root's children.
     */
    private whereBelow(id: string, path: TenantPath, descendants: boolean): CmsEntryListWhere {
        const isRoot = path.equals(TenantPath.root());
        if (descendants) {
            return isRoot ? {} : { values: { path_startsWith: path.descendantsPrefix() } };
        }
        if (!isRoot) {
            return { values: { parent: id } };
        }
        return { OR: [{ values: { parent: id } }, { values: { parent: null } }] };
    }

    private isBelow(tenant: Tenant, ancestor: TenantPath) {
        const path = TenantPath.fromStored({
            id: tenant.id,
            parent: tenant.parent,
            path: tenant.values.path
        });
        return path.isDescendantOf(ancestor);
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: ListTenantsRepository,
    dependencies: [RootTenantCms]
});
