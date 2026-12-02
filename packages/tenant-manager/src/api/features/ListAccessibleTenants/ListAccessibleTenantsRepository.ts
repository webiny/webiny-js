import { Result } from "@webiny/feature/api";
import { Tenant } from "~/shared/Tenant.js";
import type { TenantValues } from "~/shared/Tenant.js";
import type { CmsEntryListWhereValues } from "@webiny/api-headless-cms/types/index.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";
import { TenantModelNotFoundError } from "../../domain/errors.js";
import { TenantPersistenceError } from "../../domain/errors.js";
import { ListAccessibleTenantsRepository as RepositoryAbstraction } from "./abstractions.js";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/abstractions.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";

// Search results: enough to pick a tenant from; past this, more letters narrow it down.
const SEARCH_LIMIT = 50;
// Without a search, the switcher only checks whether there are more than 10 tenants: up to 10 it
// lists them all, past 10 it shows search and a short list. 11 rows answer that.
const LIST_LIMIT = 11;

class ListAccessibleTenantsRepository implements RepositoryAbstraction.Interface {
    constructor(private tenantScopes: TenantScopes.Interface) {}

    async execute(
        input: RepositoryAbstraction.Input
    ): Promise<Result<Tenant[], RepositoryAbstraction.Error>> {
        try {
            const search = input.search?.trim();
            const valuesWhere: CmsEntryListWhereValues = { status: "enabled", isInstalled: true };
            if (search) {
                valuesWhere.name_contains = search;
            }

            /* Security: the use case reads without authorization, so `entryId_in` is the only thing
               that keeps a regular user to their own tenants. Keep it whenever `tenantIds` is set.
               A user's own tenants are listed whole: the caller needs every one of them. */
            const where = input.tenantIds
                ? { entryId_in: input.tenantIds, values: valuesWhere }
                : { values: valuesWhere };
            let limit = search ? SEARCH_LIMIT : LIST_LIMIT;
            if (input.tenantIds) {
                limit = Math.max(SEARCH_LIMIT, input.tenantIds.length);
            }

            // Every tenant's entry lives in root's CMS, so this lists tenants at any depth below
            // root, wherever the request comes from.
            const listResult = await this.tenantScopes.withRootTenant(async scope => {
                const modelResult = await scope.resolve(GetModelUseCase).execute(TENANT_MODEL_ID);
                if (modelResult.isFail()) {
                    return Result.fail(new TenantModelNotFoundError());
                }

                const result = await scope
                    .resolve(ListLatestEntriesUseCase)
                    .execute<TenantValues>(modelResult.value, {
                        where,
                        // Sorted before the limit, so the first page is the first tenants by name.
                        sort: ["values_name_ASC"],
                        limit
                    });
                if (result.isFail()) {
                    return Result.fail(new TenantPersistenceError(result.error as Error));
                }
                return Result.ok(result.value);
            });

            if (listResult.isFail()) {
                return Result.fail(listResult.error);
            }

            const { entries } = listResult.value;

            const tenants = entries
                .map(entry => Tenant.from({ id: entry.entryId, values: entry.values }))
                .sort((a, b) => a.values.name.localeCompare(b.values.name));

            return Result.ok(tenants);
        } catch (error) {
            return Result.fail(new TenantPersistenceError(error as Error));
        }
    }
}

export default RepositoryAbstraction.createImplementation({
    implementation: ListAccessibleTenantsRepository,
    dependencies: [TenantScopes]
});
