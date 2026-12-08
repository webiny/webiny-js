import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DuplicatePageRepository as RepositoryAbstraction } from "./abstractions.js";
import { DuplicatePageGateway } from "./abstractions.js";
import { Page } from "~/domain/Page/Page.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { WbPageMetaRepository } from "~/features/pages/shared/abstractions.js";

class DuplicatePageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: PageListCache.Interface,
        private meta: WbPageMetaRepository.Interface,
        private gateway: DuplicatePageGateway.Interface
    ) {}

    async execute(page: Page): RepositoryAbstraction.Return {
        let result: PageGatewayDto | null;
        try {
            result = await this.gateway.execute(page.id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!result) {
            return Result.fail(new PageNotFoundError(page.id));
        }

        const duplicate = Page.create(result);
        this.cache.addItems([duplicate]);
        await this.meta.increaseTotalCount();
        return Result.ok(duplicate);
    }
}

export const DuplicatePageRepository = RepositoryAbstraction.createImplementation({
    implementation: DuplicatePageRepositoryImpl,
    dependencies: [PageListCache, WbPageMetaRepository, DuplicatePageGateway]
});
