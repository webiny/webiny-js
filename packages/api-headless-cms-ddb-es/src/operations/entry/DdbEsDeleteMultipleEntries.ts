import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryStorageOperationsDeleteEntriesParams } from "@webiny/api-headless-cms/types/index.js";
import { DeleteMultipleEntriesStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/DeleteMultipleEntriesStorageOperation.js";
import { CmsDdbEsEntryEntity } from "~/abstractions/CmsDdbEsEntryEntity.js";
import { CmsDdbEsEntriesEsEntity } from "~/abstractions/CmsDdbEsEntriesEsEntity.js";
import { CmsDdbEsDataLoaders } from "~/abstractions/CmsDdbEsDataLoaders.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { createPartitionKey } from "./keys.js";
import { createRevisionSortKey } from "./keys.js";

class DdbEsDeleteMultipleEntriesImpl implements DeleteMultipleEntriesStorageOperation.Interface {
    constructor(
        private entity: CmsDdbEsEntryEntity.Interface,
        private esEntity: CmsDdbEsEntriesEsEntity.Interface,
        private dataLoaders: CmsDdbEsDataLoaders.Interface,
        private storageModelProvider: CmsStorageModelProvider.Interface,
        private scopeTenant: ScopeTenant.Interface
    ) {}

    async execute(initialModel: CmsModel, params: CmsEntryStorageOperationsDeleteEntriesParams) {
        const { entries } = params;
        const tenant = this.scopeTenant.getId();
        const model = this.storageModelProvider.getModel(initialModel);
        /**
         * First we need all the revisions of the entries we want to delete.
         */
        const revisions = await this.dataLoaders.getAllEntryRevisions({
            model: { tenant, modelId: model.modelId },
            ids: entries
        });
        /**
         * The Elasticsearch records that exist: an entry that was never published (or was
         * unpublished) has no published record, and deleting a missing record is an error in the
         * stream handling. As DdbEsDeleteEntry does, only the stored records are deleted.
         */
        const esItems = (
            await Promise.all(
                entries.map(id =>
                    this.esEntity.queryAll({
                        partitionKey: createPartitionKey({
                            id,
                            tenant
                        }),
                        options: {
                            gte: " "
                        }
                    })
                )
            )
        ).flat();

        const entityBatch = this.entity.createEntityWriter();
        const elasticsearchEntityBatch = this.esEntity.createEntityWriter({
            delete: esItems.map(item => ({ PK: item.PK, SK: item.SK }))
        });
        for (const id of entries) {
            const partitionKey = createPartitionKey({
                id,
                tenant
            });
            /**
             * Latest and published items.
             */
            entityBatch.delete({ PK: partitionKey, SK: "L" });
            entityBatch.delete({ PK: partitionKey, SK: "P" });
        }
        /**
         * Exact revisions of all the entries
         */
        for (const revision of revisions) {
            entityBatch.delete({
                PK: createPartitionKey({
                    id: revision.id,
                    tenant
                }),
                SK: createRevisionSortKey({
                    version: revision.version
                })
            });
        }

        await entityBatch.execute();
        await elasticsearchEntityBatch.execute();

        this.dataLoaders.clearAll({
            tenant
        });
    }
}

export const DdbEsDeleteMultipleEntries =
    DeleteMultipleEntriesStorageOperation.createImplementation({
        implementation: DdbEsDeleteMultipleEntriesImpl,
        dependencies: [
            CmsDdbEsEntryEntity,
            CmsDdbEsEntriesEsEntity,
            CmsDdbEsDataLoaders,
            CmsStorageModelProvider,
            ScopeTenant
        ]
    });
