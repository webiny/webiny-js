import { Result } from "@webiny/feature/api";
import { GetEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntriesByIds/abstractions.js";
import type { CmsEntryValues, CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { TenantEntryStorages } from "../abstractions.js";

class GetEntriesByIdsWithTenantStorageDecoratorImpl implements GetEntriesByIdsUseCase.Interface {
    constructor(
        private tenantEntryStorages: TenantEntryStorages.Interface,
        private decoratee: GetEntriesByIdsUseCase.Interface
    ) {}

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        ids: string[]
    ): GetEntriesByIdsUseCase.Return<T> {
        const result = await this.decoratee.execute<T>(model, ids);
        if (result.isFail()) {
            return result;
        }
        const named = await this.tenantEntryStorages.nameIn(model, result.value);
        return Result.ok(named);
    }
}

export const GetEntriesByIdsWithTenantStorageDecorator = GetEntriesByIdsUseCase.createDecorator({
    decorator: GetEntriesByIdsWithTenantStorageDecoratorImpl,
    dependencies: [TenantEntryStorages]
});
