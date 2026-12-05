import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ReleaseLockUseCase as UseCaseAbstraction, ReleaseLockGateway } from "./abstractions.js";

class ReleaseLockUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ReleaseLockGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const lockRecord = await this.gateway.execute(params);
            return Result.ok(lockRecord);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ReleaseLockUseCase = UseCaseAbstraction.createImplementation({
    implementation: ReleaseLockUseCaseImpl,
    dependencies: [ReleaseLockGateway]
});
