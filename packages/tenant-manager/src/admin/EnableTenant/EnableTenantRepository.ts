import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { EnableTenantRepository as RepositoryAbstraction } from "./abstractions.js";
import { EnableTenantGateway } from "./abstractions.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

class EnableTenantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: EnableTenantGateway.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface
    ) {}

    async execute(tenantId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.enableTenant(tenantId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const cache = this.cacheProvider.get(TENANT_MODEL_ID);
        cache.updateItems(item => {
            if (item.entryId === tenantId) {
                return { ...item, values: { ...item.values, status: "enabled" } };
            }
            return item;
        });

        return Result.ok();
    }
}

export const EnableTenantRepository = RepositoryAbstraction.createImplementation({
    implementation: EnableTenantRepositoryImpl,
    dependencies: [EnableTenantGateway, ContentEntriesCacheProvider]
});
