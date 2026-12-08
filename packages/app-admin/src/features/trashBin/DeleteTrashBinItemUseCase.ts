import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeleteTrashBinItemUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TrashBinDeleteGateway } from "./abstractions.js";

class DeleteTrashBinItemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TrashBinDeleteGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DeleteTrashBinItemUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteTrashBinItemUseCaseImpl,
    dependencies: [TrashBinDeleteGateway]
});
