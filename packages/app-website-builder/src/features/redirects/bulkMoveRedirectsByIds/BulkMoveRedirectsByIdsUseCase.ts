import { Result } from "@webiny/feature/admin";
import { runForEachId } from "@webiny/app-admin/components/BulkActions/runForEachId.js";
import { MoveRedirectRepository } from "~/features/redirects/moveRedirect/abstractions.js";
import { BulkMoveRedirectsByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";

class BulkMoveRedirectsByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: MoveRedirectRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await runForEachId(params.ids, id =>
            this.repository.execute({ id, folderId: params.folderId })
        );

        return Result.ok({ items });
    }
}

export const BulkMoveRedirectsByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkMoveRedirectsByIdsUseCaseImpl,
    dependencies: [MoveRedirectRepository]
});
