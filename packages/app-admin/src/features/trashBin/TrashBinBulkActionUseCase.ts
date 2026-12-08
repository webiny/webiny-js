import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { TrashBinBulkActionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { TrashBinBulkActionGateway } from "./abstractions.js";

class TrashBinBulkActionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: TrashBinBulkActionGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const TrashBinBulkActionUseCase = UseCaseAbstraction.createImplementation({
    implementation: TrashBinBulkActionUseCaseImpl,
    dependencies: [TrashBinBulkActionGateway]
});
