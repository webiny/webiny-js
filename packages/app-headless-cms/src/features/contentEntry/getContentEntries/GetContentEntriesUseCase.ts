import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetContentEntriesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetContentEntriesGateway } from "./abstractions.js";

/**
 * Calls the gateway directly (there is no repository), so it turns what the gateway throws into a
 * failed `Result` itself.
 */
class GetContentEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: GetContentEntriesGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetContentEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetContentEntriesUseCaseImpl,
    dependencies: [GetContentEntriesGateway]
});
