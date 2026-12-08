import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ForceUnlockUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ForceUnlockGateway } from "./abstractions.js";

class ForceUnlockUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ForceUnlockGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const lockRecord = await this.gateway.execute(params);
            return Result.ok(lockRecord);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ForceUnlockUseCase = UseCaseAbstraction.createImplementation({
    implementation: ForceUnlockUseCaseImpl,
    dependencies: [ForceUnlockGateway]
});
