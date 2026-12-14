import { Result } from "@webiny/feature/admin";
import { BulkUnpublishPagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UnpublishPageRepository } from "~/features/pages/unpublishPage/abstractions.js";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";
import { Page } from "~/domain/Page/Page.js";

class BulkUnpublishPagesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UnpublishPageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id =>
            this.repository.execute(Page.create({ id }))
        );

        return Result.ok(items);
    }
}

export const BulkUnpublishPagesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkUnpublishPagesByIdsUseCaseImpl,
    dependencies: [UnpublishPageRepository]
});
