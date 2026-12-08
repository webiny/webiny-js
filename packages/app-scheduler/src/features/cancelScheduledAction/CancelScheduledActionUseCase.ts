import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CancelScheduledActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CancelScheduledActionGateway } from "./abstractions.js";

/*
 * There is no repository: nothing in the admin caches scheduled actions. So the use case returns
 * the gateway's error as the failed `Result` itself.
 */
class CancelScheduledActionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CancelScheduledActionGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            await this.gateway.execute(params);
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CancelScheduledActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: CancelScheduledActionUseCaseImpl,
    dependencies: [CancelScheduledActionGateway]
});
