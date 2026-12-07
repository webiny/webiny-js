import { Result } from "@webiny/feature/admin";
import { BulkDuplicatePagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DuplicatePageRepository } from "~/features/pages/duplicatePage/abstractions.js";
import { runForEachId } from "@webiny/app-admin/components/BulkActions/runForEachId.js";
import { Page } from "~/domain/Page/Page.js";

class BulkDuplicatePagesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DuplicatePageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await runForEachId(params.ids, id =>
            this.repository.execute(Page.create({ id }))
        );

        return Result.ok({ items });
    }
}

export const BulkDuplicatePagesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkDuplicatePagesByIdsUseCaseImpl,
    dependencies: [DuplicatePageRepository]
});
