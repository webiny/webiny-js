import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CheckLockStatusUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CheckLockStatusGateway } from "./abstractions.js";

class CheckLockStatusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CheckLockStatusGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const lockRecord = await this.gateway.execute(params);
            if (!lockRecord) {
                return Result.ok({ locked: false });
            }
            return Result.ok({ locked: true, lockRecord });
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CheckLockStatusUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckLockStatusUseCaseImpl,
    dependencies: [CheckLockStatusGateway]
});
