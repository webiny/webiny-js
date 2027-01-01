import type {
    CmsModel,
    CmsEntryStorageOperationsDeleteEntriesParams
} from "@webiny/api-headless-cms/types/index.js";
import { DeleteMultipleEntriesStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/DeleteMultipleEntriesStorageOperation.js";
import { CmsDdbEsEntryEntity } from "~/abstractions/CmsDdbEsEntryEntity.js";
import { CmsDdbEsEntriesEsEntity } from "~/abstractions/CmsDdbEsEntriesEsEntity.js";
import { CmsDdbEsDataLoaders } from "~/abstractions/CmsDdbEsDataLoaders.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { EntryPartitionKey } from "@webiny/api-headless-cms-ddb/domain/EntryPartitionKey.js";
import { EntrySortKey } from "@webiny/api-headless-cms-ddb/domain/EntrySortKey.js";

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
                        partitionKey: EntryPartitionKey.from(tenant, id).toString(),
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
            const partitionKey = EntryPartitionKey.from(tenant, id).toString();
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
                PK: EntryPartitionKey.from(tenant, revision.id).toString(),
                SK: EntrySortKey.revision(revision.version).toString()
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
