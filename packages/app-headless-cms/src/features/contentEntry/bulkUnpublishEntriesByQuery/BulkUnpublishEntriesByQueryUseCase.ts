import { Result } from "@webiny/feature/admin";
import { BulkActionRepository } from "~/features/contentEntry/bulkAction/abstractions.js";
import { BulkUnpublishEntriesByQueryUseCase as UseCaseAbstraction } from "./abstractions.js";

class BulkUnpublishEntriesByQueryUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: BulkActionRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const { model, where, search } = params;
        const result = await this.repository.execute({
            model,
            action: "Unpublish",
            where,
            search
        });

        if (result.isFail()) {
            return Result.fail(result.error);
        }

        return Result.ok({ taskId: result.value.id });
    }
}

export const BulkUnpublishEntriesByQueryUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkUnpublishEntriesByQueryUseCaseImpl,
    dependencies: [BulkActionRepository]
});
