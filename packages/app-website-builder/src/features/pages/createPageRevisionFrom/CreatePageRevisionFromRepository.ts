import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CreatePageRevisionFromRepository as RepositoryAbstraction } from "./abstractions.js";
import { CreatePageRevisionFromGateway } from "./abstractions.js";
import { Page } from "~/domain/Page/Page.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import { PageRevision } from "~/domain/PageRevision/PageRevision.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";
import { PageRevisionsCache } from "~/features/pages/shared/abstractions.js";

class CreatePageRevisionFromRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: PageListCache.Interface,
        private revisionsCache: PageRevisionsCache.Interface,
        private gateway: CreatePageRevisionFromGateway.Interface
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

        const newPage = Page.create(result);

        // The page list only ever shows the latest revision, so the source revision is replaced.
        this.cache.updateItems(p => {
            if (p.id === page.id) {
                return newPage;
            }
            return p;
        });

        // The revisions list, on the other hand, shows every revision, so this is an insert.
        this.revisionsCache.addItems([PageRevision.createFromPage(newPage)]);

        return Result.ok(newPage);
    }
}

export const CreatePageRevisionFromRepository = RepositoryAbstraction.createImplementation({
    implementation: CreatePageRevisionFromRepositoryImpl,
    dependencies: [PageListCache, PageRevisionsCache, CreatePageRevisionFromGateway]
});
