import WebinyError from "@webiny/error";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryStorageOperationsCreateRevisionFromParams } from "@webiny/api-headless-cms/types/index.js";
import { CONTENT_ENTRY_STATUS } from "@webiny/api-headless-cms/types/index.js";
import { CreateEntryRevisionFromStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/CreateEntryRevisionFromStorageOperation.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { CmsDdbEntryEntity } from "~/abstractions/CmsDdbEntryEntity.js";
import { CmsDdbDataLoaders } from "~/abstractions/CmsDdbDataLoaders.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { createEntryLatestKeys } from "~/operations/entry/keys.js";
import { createEntryPublishedKeys } from "~/operations/entry/keys.js";
import { createEntryRevisionKeys } from "~/operations/entry/keys.js";
import { convertToStorageEntry } from "./storageEntryUtils.js";

class DdbCreateEntryRevisionFromImpl implements CreateEntryRevisionFromStorageOperation.Interface {
    constructor(
        private entity: CmsDdbEntryEntity.Interface,
        private dataLoaders: CmsDdbDataLoaders.Interface,
        private storageModelProvider: CmsStorageModelProvider.Interface,
        private scopeTenant: ScopeTenant.Interface
    ) {}

    async execute<T extends CmsEntryValues = CmsEntryValues>(
        initialModel: CmsModel,
        params: CmsEntryStorageOperationsCreateRevisionFromParams<T>
    ) {
        const { entry, storageEntry: initialStorageEntry } = params;
        const tenant = this.scopeTenant.getId();
        const model = this.storageModelProvider.getModel(initialModel);

        const storageEntry = {
            ...convertToStorageEntry({
                storageEntry: initialStorageEntry,
                model
            }),
            tenant
        };

        /**
         * We need to:
         *  - create the main entry item
         *  - update the latest entry item to the current one
         *  - if the entry's status was set to "published":
         *      - update the published entry item to the current one
         *      - unpublish previously published revision (if any)
         */
        const entityBatch = this.entity.createEntityWriter({
            put: [
                {
                    ...createEntryRevisionKeys(storageEntry, tenant),
                    data: {
                        ...storageEntry
                    }
                },
                {
                    ...createEntryLatestKeys(storageEntry, tenant),
                    data: {
                        ...storageEntry
                    }
                }
            ]
        });

        const isPublished = entry.status === "published";
        if (isPublished) {
            entityBatch.put({
                ...createEntryPublishedKeys(storageEntry, tenant),
                data: {
                    ...storageEntry
                }
            });

            // Unpublish previously published revision (if any).
            const [publishedRevisionStorageEntry] =
                await this.dataLoaders.getPublishedRevisionByEntryId({
                    model: { tenant, modelId: model.modelId },
                    ids: [entry.id]
                });

            if (publishedRevisionStorageEntry) {
                entityBatch.put({
                    ...createEntryRevisionKeys(publishedRevisionStorageEntry, tenant),
                    data: {
                        ...publishedRevisionStorageEntry,
                        status: CONTENT_ENTRY_STATUS.UNPUBLISHED
                    }
                });
            }
        }

        try {
            await entityBatch.execute();
            this.dataLoaders.clearAll({ tenant });
        } catch (ex) {
            throw new WebinyError(
                ex.message || "Could not create revision from given entry.",
                ex.code || "CREATE_REVISION_ERROR",
                {
                    error: ex,
                    entry,
                    storageEntry
                }
            );
        }
        /**
         * There are no modifications on the entry created so just return the data.
         */
        return initialStorageEntry;
    }
}

export const DdbCreateEntryRevisionFrom =
    CreateEntryRevisionFromStorageOperation.createImplementation({
        implementation: DdbCreateEntryRevisionFromImpl,
        dependencies: [CmsDdbEntryEntity, CmsDdbDataLoaders, CmsStorageModelProvider, ScopeTenant]
    });
