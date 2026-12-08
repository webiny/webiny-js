import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdatePageRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdatePageGateway } from "./abstractions.js";
import type { PageDto } from "./PageDto.js";
import type { PageGqlDto } from "./PageGqlDto.js";
import { Page } from "~/domain/Page/Page.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";

class UpdatePageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private listCache: PageListCache.Interface,
        private detailsCache: FullPageCache.Interface,
        private gateway: UpdatePageGateway.Interface
    ) {}

    async execute(page: Page): RepositoryAbstraction.Return {
        const dto: PageDto = {
            id: page.id,
            properties: page.properties,
            metadata: page.metadata,
            elements: page.elements,
            bindings: page.bindings,
            extensions: page.extensions
        };

        let result: PageGqlDto | null;
        try {
            result = await this.gateway.execute(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!result) {
            return Result.fail(new PageNotFoundError(page.id));
        }

        const updated = result;

        this.listCache.updateItems(existingPage => {
            if (existingPage.id === page.id) {
                return Page.create(updated);
            }
            return existingPage;
        });

        this.detailsCache.updateItems(existingPage => {
            if (existingPage.id === page.id) {
                return Page.create(updated);
            }
            return existingPage;
        });

        return Result.ok();
    }
}

export const UpdatePageRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdatePageRepositoryImpl,
    dependencies: [PageListCache, FullPageCache, UpdatePageGateway]
});
