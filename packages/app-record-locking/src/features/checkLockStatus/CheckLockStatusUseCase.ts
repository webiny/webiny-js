import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    CheckLockStatusUseCase as UseCaseAbstraction,
    CheckLockStatusGateway
} from "./abstractions.js";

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
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const CheckLockStatusUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckLockStatusUseCaseImpl,
    dependencies: [CheckLockStatusGateway]
});
