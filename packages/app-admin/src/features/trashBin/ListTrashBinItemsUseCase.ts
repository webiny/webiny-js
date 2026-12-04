import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ListTrashBinItemsUseCase as UseCaseAbstraction,
    TrashBinListGateway
} from "./abstractions.js";

class ListTrashBinItemsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TrashBinListGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListTrashBinItemsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListTrashBinItemsUseCaseImpl,
    dependencies: [TrashBinListGateway]
});
