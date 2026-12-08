import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeletePageRepository as RepositoryAbstraction } from "./abstractions.js";
import { DeletePageGateway } from "./abstractions.js";
import type { Page } from "~/domain/Page/Page.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { WbPageMetaRepository } from "~/features/pages/shared/abstractions.js";

class DeletePageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: PageListCache.Interface,
        private meta: WbPageMetaRepository.Interface,
        private gateway: DeletePageGateway.Interface
    ) {}

    async execute(page: Page, permanently = false): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(page.id, permanently);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.removeItems(p => p.id === page.id);
        await this.meta.decreaseTotalCount();

        return Result.ok();
    }
}

export const DeletePageRepository = RepositoryAbstraction.createImplementation({
    implementation: DeletePageRepositoryImpl,
    dependencies: [PageListCache, WbPageMetaRepository, DeletePageGateway]
});
