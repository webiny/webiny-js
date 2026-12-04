import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    DeleteTrashBinItemUseCase as UseCaseAbstraction,
    TrashBinDeleteGateway
} from "./abstractions.js";

class DeleteTrashBinItemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TrashBinDeleteGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const DeleteTrashBinItemUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteTrashBinItemUseCaseImpl,
    dependencies: [TrashBinDeleteGateway]
});
