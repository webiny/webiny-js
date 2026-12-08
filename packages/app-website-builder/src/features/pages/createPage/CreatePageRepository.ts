import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CreatePageRepository as RepositoryAbstraction } from "./abstractions.js";
import { CreatePageGateway } from "./abstractions.js";
import type { PageDto } from "./PageDto.js";
import type { PageGqlDto } from "./PageGqlDto.js";
import { Page } from "~/domain/Page/Page.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";

class CreatePageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: PageListCache.Interface,
        private gateway: CreatePageGateway.Interface
    ) {}

    async execute(page: Page): RepositoryAbstraction.Return {
        const dto: PageDto = {
            location: page.location,
            properties: page.properties,
            metadata: page.metadata,
            elements: page.elements,
            bindings: page.bindings,
            extensions: page.extensions
        };

        let result: PageGqlDto;
        try {
            result = await this.gateway.execute(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        const newPage = Page.create(result);
        this.cache.addItems([newPage]);
        return Result.ok(newPage);
    }
}

export const CreatePageRepository = RepositoryAbstraction.createImplementation({
    implementation: CreatePageRepositoryImpl,
    dependencies: [PageListCache, CreatePageGateway]
});
