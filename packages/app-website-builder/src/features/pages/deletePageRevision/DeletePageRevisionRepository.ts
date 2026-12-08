import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeletePageRevisionGateway } from "./abstractions.js";
import { DeletePageRevisionRepository as RepositoryAbstraction } from "./abstractions.js";
import type { Page } from "~/domain/Page/Page.js";
import { PageRevisionsCache } from "~/features/pages/shared/abstractions.js";

class DeletePageRevisionRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private readonly revisionsCache: PageRevisionsCache.Interface,
        private readonly gateway: DeletePageRevisionGateway.Interface
    ) {}

    async execute(page: Page): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(page.id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.revisionsCache.removeItems(revision => revision.id === page.id);

        return Result.ok();
    }
}

export const DeletePageRevisionRepository = RepositoryAbstraction.createImplementation({
    implementation: DeletePageRevisionRepositoryImpl,
    dependencies: [PageRevisionsCache, DeletePageRevisionGateway]
});
