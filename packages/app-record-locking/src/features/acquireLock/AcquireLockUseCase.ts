import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { AcquireLockUseCase as UseCaseAbstraction, AcquireLockGateway } from "./abstractions.js";

class AcquireLockUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: AcquireLockGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const lockRecord = await this.gateway.execute(params);
            return Result.ok(lockRecord);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const AcquireLockUseCase = UseCaseAbstraction.createImplementation({
    implementation: AcquireLockUseCaseImpl,
    dependencies: [AcquireLockGateway]
});
