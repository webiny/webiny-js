import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListGlobalComponentsGateway } from "./abstractions.js";
import { ListGlobalComponentsUseCase as UseCaseAbstraction } from "./abstractions.js";

/**
 * A pass-through use case: there is nothing to cache, so it calls the gateway and returns what the
 * gateway threw as the failed `Result`.
 */
class ListGlobalComponentsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListGlobalComponentsGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListGlobalComponentsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListGlobalComponentsUseCaseImpl,
    dependencies: [ListGlobalComponentsGateway]
});
