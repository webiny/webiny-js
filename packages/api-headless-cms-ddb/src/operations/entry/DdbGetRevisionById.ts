import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryStorageOperationsGetRevisionParams } from "@webiny/api-headless-cms/types/index.js";
import { GetRevisionByIdStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/GetRevisionByIdStorageOperation.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CmsDdbDataLoaders } from "~/abstractions/CmsDdbDataLoaders.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { convertFromStorageEntry } from "./storageEntryUtils.js";

class DdbGetRevisionByIdImpl implements GetRevisionByIdStorageOperation.Interface {
    constructor(
        private dataLoaders: CmsDdbDataLoaders.Interface,
        private storageModelProvider: CmsStorageModelProvider.Interface,
        private scopeTenant: ScopeTenant.Interface
    ) {}

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        params: CmsEntryStorageOperationsGetRevisionParams
    ) {
        const tenant = this.scopeTenant.getId();
        const model = this.storageModelProvider.getModel<T>(initialModel);

        const [entry] = await this.dataLoaders.getRevisionById<T>({
            model: { tenant, modelId: model.modelId },
            ids: [params.id]
        });
        if (!entry) {
            return null;
        }
        return convertFromStorageEntry<T>({ model, storageEntry: entry });
    }
}

export const DdbGetRevisionById = GetRevisionByIdStorageOperation.createImplementation({
    implementation: DdbGetRevisionByIdImpl,
    dependencies: [CmsDdbDataLoaders, CmsStorageModelProvider, ScopeTenant]
});
