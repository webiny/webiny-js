import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetPageRevisionsRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetPageRevisionsGateway } from "./abstractions.js";
import type { PageRevisionGatewayDto } from "./PageRevisionGatewayDto.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import { PageRevision } from "~/domain/PageRevision/PageRevision.js";
import { PageRevisionsCache } from "~/features/pages/shared/abstractions.js";

class GetPageRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: PageRevisionsCache.Interface,
        private gateway: GetPageRevisionsGateway.Interface
    ) {}

    async execute(pageId: string): RepositoryAbstraction.Return {
        let response: PageRevisionGatewayDto[] | null;
        try {
            response = await this.gateway.execute(pageId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!response) {
            return Result.fail(new PageNotFoundError(pageId));
        }

        const revisions = response.map(revision => PageRevision.create(revision));
        this.cache.addItems(revisions);
        return Result.ok(revisions);
    }
}

export const GetPageRevisionsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetPageRevisionsRepositoryImpl,
    dependencies: [PageRevisionsCache, GetPageRevisionsGateway]
});
