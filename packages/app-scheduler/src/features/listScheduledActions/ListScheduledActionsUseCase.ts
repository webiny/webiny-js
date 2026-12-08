import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListScheduledActionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListScheduledActionsGateway } from "./abstractions.js";

/*
 * There is no repository: nothing in the admin caches scheduled actions. So the use case returns
 * the gateway's error as the failed `Result` itself.
 */
class ListScheduledActionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListScheduledActionsGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListScheduledActionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListScheduledActionsUseCaseImpl,
    dependencies: [ListScheduledActionsGateway]
});
