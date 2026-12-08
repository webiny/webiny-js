import WebinyError from "@webiny/error";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryStorageOperationsGetPreviousRevisionParams } from "@webiny/api-headless-cms/types/index.js";
import { GetPreviousRevisionStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/GetPreviousRevisionStorageOperation.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CmsDdbEntryEntity } from "~/abstractions/CmsDdbEntryEntity.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { createPartitionKey } from "~/operations/entry/keys.js";
import { convertFromStorageEntry } from "./storageEntryUtils.js";

class DdbGetPreviousRevisionImpl implements GetPreviousRevisionStorageOperation.Interface {
    constructor(
        private entity: CmsDdbEntryEntity.Interface,
        private storageModelProvider: CmsStorageModelProvider.Interface,
        private scopeTenant: ScopeTenant.Interface
    ) {}

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        params: CmsEntryStorageOperationsGetPreviousRevisionParams
    ) {
        const tenant = this.scopeTenant.getId();
        const model = this.storageModelProvider.getModel<T>(initialModel);

        const { entryId, version } = params;
        const partitionKey = createPartitionKey({
            tenant,
            id: entryId
        });

        const unfilteredRevisions = await this.entity.queryAll({
            partitionKey,
            options: {
                beginsWith: `REV#`,
                reverse: true
            }
        });
        /**
         * The partition key does not include the model, so filter by it as well.
         */
        const filteredRevisions = unfilteredRevisions.filter(item => {
            return item.data.modelId === model.modelId && item.data.version < version;
        });
        const storageEntry = filteredRevisions[0];
        if (!storageEntry) {
            return null;
        }

        try {
            return convertFromStorageEntry({
                storageEntry: storageEntry.data,
                model
            });
        } catch (ex) {
            throw new WebinyError(
                ex.message || "Could not get previous version of given entry.",
                ex.code || "GET_PREVIOUS_VERSION_ERROR",
                {
                    ...params,
                    error: ex,
                    partitionKey,
                    model
                }
            );
        }
    }
}

export const DdbGetPreviousRevision = GetPreviousRevisionStorageOperation.createImplementation({
    implementation: DdbGetPreviousRevisionImpl,
    dependencies: [CmsDdbEntryEntity, CmsStorageModelProvider, ScopeTenant]
});
