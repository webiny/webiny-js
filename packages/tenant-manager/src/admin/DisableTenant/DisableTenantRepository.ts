import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DisableTenantRepository as RepositoryAbstraction } from "./abstractions.js";
import { DisableTenantGateway } from "./abstractions.js";
import { ContentEntriesCacheProvider } from "@webiny/app-headless-cms/features/contentEntry/abstractions.js";
import { TENANT_MODEL_ID } from "~/shared/constants.js";

class DisableTenantRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: DisableTenantGateway.Interface,
        private cacheProvider: ContentEntriesCacheProvider.Interface
    ) {}

    async execute(tenantId: string): RepositoryAbstraction.Return {
        try {
            await this.gateway.disableTenant(tenantId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const cache = this.cacheProvider.get(TENANT_MODEL_ID);
        cache.updateItems(item => {
            if (item.entryId === tenantId) {
                return { ...item, values: { ...item.values, status: "disabled" } };
            }
            return item;
        });

        return Result.ok();
    }
}

export const DisableTenantRepository = RepositoryAbstraction.createImplementation({
    implementation: DisableTenantRepositoryImpl,
    dependencies: [DisableTenantGateway, ContentEntriesCacheProvider]
});
