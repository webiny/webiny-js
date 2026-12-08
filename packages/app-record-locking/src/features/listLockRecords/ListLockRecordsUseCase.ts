import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListLockRecordsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListLockRecordsGateway } from "./abstractions.js";

class ListLockRecordsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListLockRecordsGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const lockRecords = await this.gateway.execute(params);
            return Result.ok(lockRecords);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListLockRecordsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListLockRecordsUseCaseImpl,
    dependencies: [ListLockRecordsGateway]
});
