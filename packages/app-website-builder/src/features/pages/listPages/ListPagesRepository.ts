import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListPagesRepository as RepositoryAbstraction } from "./abstractions.js";
import { ListPagesGateway } from "./abstractions.js";
import { type IListPagesGatewayResult } from "./abstractions.js";
import { PageListCache } from "~/features/pages/shared/abstractions.js";

class ListPagesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private gateway: ListPagesGateway.Interface,
        private cache: PageListCache.Interface
    ) {}

    async execute(params: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        let result: IListPagesGatewayResult;
        try {
            result = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.addItems(result.data);
        return Result.ok(result);
    }
}

export const ListPagesRepository = RepositoryAbstraction.createImplementation({
    implementation: ListPagesRepositoryImpl,
    dependencies: [ListPagesGateway, PageListCache]
});
