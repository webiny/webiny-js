import { Result } from "@webiny/feature/api";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/abstractions.js";
import type { CmsEntryValues, CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { TenantEntryStorages } from "../abstractions.js";

class ListLatestEntriesWithTenantStorageDecoratorImpl
    implements ListLatestEntriesUseCase.Interface
{
    constructor(
        private tenantEntryStorages: TenantEntryStorages.Interface,
        private decoratee: ListLatestEntriesUseCase.Interface
    ) {}

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        params?: ListLatestEntriesUseCase.Params
    ): ListLatestEntriesUseCase.Return<T> {
        const result = await this.decoratee.execute<T>(model, params);
        if (result.isFail()) {
            return result;
        }
        const { entries, meta } = result.value;
        const named = await this.tenantEntryStorages.nameIn(model, entries);
        return Result.ok({ entries: named, meta });
    }
}

export const ListLatestEntriesWithTenantStorageDecorator = ListLatestEntriesUseCase.createDecorator(
    {
        decorator: ListLatestEntriesWithTenantStorageDecoratorImpl,
        dependencies: [TenantEntryStorages]
    }
);
