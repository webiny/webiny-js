import { Result } from "@webiny/feature/admin";
import { BulkPublishPagesByIdsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { PublishPageRepository } from "~/features/pages/publishPage/abstractions.js";
import { BulkItem } from "@webiny/app-admin/components/BulkActions/BulkItem.js";
import { Page } from "~/domain/Page/Page.js";

class BulkPublishPagesByIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: PublishPageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        const items = await BulkItem.collect(params.ids, id =>
            this.repository.execute(Page.create({ id }))
        );

        return Result.ok(items);
    }
}

export const BulkPublishPagesByIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: BulkPublishPagesByIdsUseCaseImpl,
    dependencies: [PublishPageRepository]
});
