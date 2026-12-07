import { Result } from "@webiny/feature/admin";
import { BulkMovePagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MovePageRepository } from "~/features/pages/movePage/abstractions.js";
import { runForEachId } from "~/features/pages/shared/runForEachId.js";

class BulkMovePagesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: MovePageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await runForEachId(params.ids, id =>
            this.repository.execute(id, params.folderId)
        );

        return Result.ok({ items });
    }
}

export const BulkMovePagesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkMovePagesByIdsUseCaseImpl,
    dependencies: [MovePageRepository]
});
