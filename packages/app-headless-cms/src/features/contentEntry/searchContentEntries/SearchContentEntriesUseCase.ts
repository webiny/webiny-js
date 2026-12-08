import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { SearchContentEntriesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { SearchContentEntriesGateway } from "./abstractions.js";

/**
 * Calls the gateway directly (there is no repository), so it turns what the gateway throws into a
 * failed `Result` itself.
 */
class SearchContentEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: SearchContentEntriesGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const SearchContentEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: SearchContentEntriesUseCaseImpl,
    dependencies: [SearchContentEntriesGateway]
});
