import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListTrashBinItemsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TrashBinListGateway } from "./abstractions.js";

class ListTrashBinItemsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TrashBinListGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListTrashBinItemsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListTrashBinItemsUseCaseImpl,
    dependencies: [TrashBinListGateway]
});
