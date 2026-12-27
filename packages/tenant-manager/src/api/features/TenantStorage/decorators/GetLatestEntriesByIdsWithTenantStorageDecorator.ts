import { Result } from "@webiny/feature/api";
import { GetLatestEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetLatestEntriesByIds/abstractions.js";
import type { CmsEntryValues, CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { TenantEntryStorages } from "../abstractions.js";

class GetLatestEntriesByIdsWithTenantStorageDecoratorImpl
    implements GetLatestEntriesByIdsUseCase.Interface
{
    constructor(
        private tenantEntryStorages: TenantEntryStorages.Interface,
        private decoratee: GetLatestEntriesByIdsUseCase.Interface
    ) {}

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        ids: string[]
    ): GetLatestEntriesByIdsUseCase.Return<T> {
        const result = await this.decoratee.execute<T>(model, ids);
        if (result.isFail()) {
            return result;
        }
        const named = await this.tenantEntryStorages.nameIn(model, result.value);
        return Result.ok(named);
    }
}

export const GetLatestEntriesByIdsWithTenantStorageDecorator =
    GetLatestEntriesByIdsUseCase.createDecorator({
        decorator: GetLatestEntriesByIdsWithTenantStorageDecoratorImpl,
        dependencies: [TenantEntryStorages]
    });
