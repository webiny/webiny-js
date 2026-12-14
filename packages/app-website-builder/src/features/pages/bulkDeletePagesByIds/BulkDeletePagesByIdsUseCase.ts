import { Result } from "@webiny/feature/admin";
import { BulkDeletePagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeletePageRepository } from "~/features/pages/deletePage/abstractions.js";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";
import { Page } from "~/domain/Page/Page.js";

class BulkDeletePagesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeletePageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id =>
            this.repository.execute(Page.create({ id }), params.permanently)
        );

        return Result.ok(items);
    }
}

export const BulkDeletePagesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkDeletePagesByIdsUseCaseImpl,
    dependencies: [DeletePageRepository]
});
