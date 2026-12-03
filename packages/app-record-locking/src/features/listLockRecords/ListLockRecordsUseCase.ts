import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListLockRecordsUseCase as UseCaseAbstraction,
    ListLockRecordsGateway
} from "./abstractions.js";

class ListLockRecordsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListLockRecordsGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const lockRecords = await this.gateway.execute(params);
            return Result.ok(lockRecords);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListLockRecordsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListLockRecordsUseCaseImpl,
    dependencies: [ListLockRecordsGateway]
});
