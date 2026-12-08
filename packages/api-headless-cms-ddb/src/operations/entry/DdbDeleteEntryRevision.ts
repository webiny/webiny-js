import WebinyError from "@webiny/error";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryStorageOperationsDeleteRevisionParams } from "@webiny/api-headless-cms/types/index.js";
import { DeleteEntryRevisionStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/DeleteEntryRevisionStorageOperation.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CmsDdbEntryEntity } from "~/abstractions/CmsDdbEntryEntity.js";
import { CmsDdbDataLoaders } from "~/abstractions/CmsDdbDataLoaders.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { createEntryLatestKeys } from "~/operations/entry/keys.js";
import { createEntryRevisionKeys } from "~/operations/entry/keys.js";
import { createPartitionKey } from "~/operations/entry/keys.js";
import { createPublishedSortKey } from "~/operations/entry/keys.js";
import { createRevisionSortKey } from "~/operations/entry/keys.js";
import { convertFromStorageEntry } from "./storageEntryUtils.js";
import { convertToStorageEntry } from "./storageEntryUtils.js";

class DdbDeleteEntryRevisionImpl implements DeleteEntryRevisionStorageOperation.Interface {
    constructor(
        private entity: CmsDdbEntryEntity.Interface,
        private dataLoaders: CmsDdbDataLoaders.Interface,
        private storageModelProvider: CmsStorageModelProvider.Interface,
        private scopeTenant: ScopeTenant.Interface
    ) {}

    private async getPublishedRevisionByEntryId<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        tenant: string,
        params: { id: string }
    ) {
        const model = this.storageModelProvider.getModel<T>(initialModel);

        const items = await this.dataLoaders.getPublishedRevisionByEntryId<T>({
            model: { tenant, modelId: model.modelId },
            ids: [params.id]
        });
        const item = items.shift() || null;
        if (!item) {
            return null;
        }
        return convertFromStorageEntry({
            storageEntry: item,
            model
        });
    }

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        params: CmsEntryStorageOperationsDeleteRevisionParams<T>
    ) {
        const { entry, latestEntry, latestStorageEntry: initialLatestStorageEntry } = params;
        const tenant = this.scopeTenant.getId();

        const model = this.storageModelProvider.getModel(initialModel);

        const partitionKey = createPartitionKey({
            id: entry.id,
            tenant
        });

        const entityBatch = this.entity.createEntityWriter({
            delete: [
                {
                    PK: partitionKey,
                    SK: createRevisionSortKey(entry)
                }
            ]
        });

        const publishedStorageEntry = await this.getPublishedRevisionByEntryId(
            model,
            tenant,
            entry
        );

        /**
         * If revision we are deleting is the published one as well, we need to delete those records as well.
         */
        if (publishedStorageEntry && entry.id === publishedStorageEntry.id) {
            entityBatch.delete({
                PK: partitionKey,
                SK: createPublishedSortKey()
            });
        }

        if (initialLatestStorageEntry) {
            const latestStorageEntry = {
                ...convertToStorageEntry({
                    storageEntry: initialLatestStorageEntry,
                    model
                }),
                tenant
            };
            entityBatch.put({
                ...createEntryLatestKeys(latestStorageEntry, tenant),
                data: {
                    ...latestStorageEntry
                }
            });

            // Do an update on the latest revision. We need to update the latest revision's
            // entry-level meta fields to match the previous revision's entry-level meta fields.
            entityBatch.put({
                ...createEntryRevisionKeys(latestStorageEntry, tenant),
                data: {
                    ...latestStorageEntry
                }
            });
        }
        try {
            await entityBatch.execute();

            this.dataLoaders.clearAll({ tenant });
        } catch (ex) {
            throw new WebinyError(ex.message, ex.code, {
                error: ex,
                entry,
                latestEntry
            });
        }
    }
}

export const DdbDeleteEntryRevision = DeleteEntryRevisionStorageOperation.createImplementation({
    implementation: DdbDeleteEntryRevisionImpl,
    dependencies: [CmsDdbEntryEntity, CmsDdbDataLoaders, CmsStorageModelProvider, ScopeTenant]
});
