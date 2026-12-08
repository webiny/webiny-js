import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { RestoreTrashBinItemUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TrashBinRestoreGateway } from "./abstractions.js";

class RestoreTrashBinItemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TrashBinRestoreGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(id));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const RestoreTrashBinItemUseCase = UseCaseAbstraction.createImplementation({
    implementation: RestoreTrashBinItemUseCaseImpl,
    dependencies: [TrashBinRestoreGateway]
});
