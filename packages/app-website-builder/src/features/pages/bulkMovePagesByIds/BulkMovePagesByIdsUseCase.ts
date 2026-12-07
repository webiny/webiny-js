import { Result } from "@webiny/feature/admin";
import { BulkMovePagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MovePageRepository } from "~/features/pages/movePage/abstractions.js";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";

class BulkMovePagesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: MovePageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id =>
            this.repository.execute(id, params.folderId)
        );

        return Result.ok(items);
    }
}

export const BulkMovePagesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkMovePagesByIdsUseCaseImpl,
    dependencies: [MovePageRepository]
});
