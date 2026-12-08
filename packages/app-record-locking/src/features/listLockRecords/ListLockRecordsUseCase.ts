import { ListLockRecordsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListLockRecordsGateway } from "./abstractions.js";
import { type IListLockRecordsParams } from "./abstractions.js";

class ListLockRecordsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListLockRecordsGateway.Interface) {}

    async execute(params: IListLockRecordsParams) {
        return this.gateway.execute(params);
    }
}

export const ListLockRecordsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListLockRecordsUseCaseImpl,
    dependencies: [ListLockRecordsGateway]
});
