import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ReleaseLockUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ReleaseLockGateway } from "./abstractions.js";

class ReleaseLockUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ReleaseLockGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const lockRecord = await this.gateway.execute(params);
            return Result.ok(lockRecord);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ReleaseLockUseCase = UseCaseAbstraction.createImplementation({
    implementation: ReleaseLockUseCaseImpl,
    dependencies: [ReleaseLockGateway]
});
