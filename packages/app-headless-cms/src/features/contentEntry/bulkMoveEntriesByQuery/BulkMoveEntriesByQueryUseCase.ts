import { Result } from "@webiny/feature/admin";
import { BulkActionRepository } from "~/features/contentEntry/bulkAction/abstractions.js";
import { BulkMoveEntriesByQueryUseCase as UseCaseAbstraction } from "./abstractions.js";

class BulkMoveEntriesByQueryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: BulkActionRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const { model, where, search, folderId } = params;
        const location = (where?.wbyAco_location ?? {}) as Record<string, unknown>;
        const result = await this.repository.execute({
            model,
            action: "MoveToFolder",
            // Entries already in the folder are left out of the task.
            where: { ...where, wbyAco_location: { ...location, folderId_not: folderId } },
            search,
            data: { folderId }
        });

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        return Result.ok({ taskId: result.value.id });
    }
}

export const BulkMoveEntriesByQueryUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkMoveEntriesByQueryUseCaseImpl,
    dependencies: [BulkActionRepository]
});
