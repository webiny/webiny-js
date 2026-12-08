import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetPageRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetPageGateway } from "./abstractions.js";
import type { PageGatewayDto } from "./PageGatewayDto.js";
import { Page } from "~/domain/Page/Page.js";
import { PageNotFoundError } from "~/domain/Page/errors.js";
import { FullPageCache } from "~/features/pages/shared/abstractions.js";

class GetPageRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: FullPageCache.Interface,
        private gateway: GetPageGateway.Interface
    ) {}

    async execute(id: string): RepositoryAbstraction.Return {
        const existingPage = this.cache.getItem(page => page.id === id);
        if (existingPage) {
            return Result.ok(existingPage);
        }

        let response: PageGatewayDto | null;
        try {
            response = await this.gateway.execute(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!response) {
            return Result.fail(new PageNotFoundError(id));
        }

        const page = Page.create(response);
        this.cache.addItems([page]);
        return Result.ok(page);
    }
}

export const GetPageRepository = RepositoryAbstraction.createImplementation({
    implementation: GetPageRepositoryImpl,
    dependencies: [FullPageCache, GetPageGateway]
});
