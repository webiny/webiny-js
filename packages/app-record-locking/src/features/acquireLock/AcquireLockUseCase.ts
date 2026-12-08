import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { AcquireLockUseCase as UseCaseAbstraction } from "./abstractions.js";
import { AcquireLockGateway } from "./abstractions.js";

class AcquireLockUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: AcquireLockGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const lockRecord = await this.gateway.execute(params);
            return Result.ok(lockRecord);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const AcquireLockUseCase = UseCaseAbstraction.createImplementation({
    implementation: AcquireLockUseCaseImpl,
    dependencies: [AcquireLockGateway]
});
