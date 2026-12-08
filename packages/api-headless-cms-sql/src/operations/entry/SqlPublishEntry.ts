import type { Knex } from "knex";
import type { CmsEntryStorageOperationsPublishParams } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsStorageEntry } from "@webiny/api-headless-cms/types/index.js";
import { PublishEntryStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/PublishEntryStorageOperation.js";
import { KnexClient } from "@webiny/api-core-sql";
import { EntryTableManager } from "~/features/entryTableManager/abstractions.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import type { IEntryRow } from "./types.js";
import { entryToRow } from "./mappers.js";
import { createModelEntryQuery } from "./queryHelpers.js";
import { syncEntryToLatest } from "./queryHelpers.js";

class SqlPublishEntryImpl implements PublishEntryStorageOperation.Interface {
    private readonly knex: Knex;

    public constructor(
        knexClient: KnexClient.Interface,
        private readonly entryTableManager: EntryTableManager.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        this.knex = knexClient.client;
    }

    private modelQuery(tenant: string, model: CmsModel): Knex.QueryBuilder<IEntryRow> {
        return createModelEntryQuery(this.knex, this.entryTableManager.getTableName(), {
            tenant,
            modelId: model.modelId
        });
    }

    async execute<T extends CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsPublishParams<T>
    ) {
        const tenant = this.scopeTenant.getId();

        await this.entryTableManager.ensureTable();

        const oldPublishedRows = await this.modelQuery(tenant, model)
            .andWhere("entryId", params.entry.entryId)
            .andWhere("isPublished", true);

        for (const row of oldPublishedRows) {
            const parsed = JSON.parse(row.data);
            parsed.isPublished = false;
            parsed.status = "unpublished";

            await this.modelQuery(tenant, model)
                .andWhere("id", row.id)
                .update({ isPublished: false, data: JSON.stringify(parsed) });
        }

        const existing = await this.modelQuery(tenant, model)
            .andWhere("id", params.storageEntry.id)
            .first();
        const se = params.storageEntry as CmsStorageEntry;
        se.isLatest = existing?.isLatest ?? se.isLatest;
        se.isPublished = true;

        const row = entryToRow(se, tenant);
        const { isLatest: _il, ...rowWithoutIsLatest } = row;

        await this.modelQuery(tenant, model)
            .andWhere("id", params.storageEntry.id)
            .update(rowWithoutIsLatest);

        const liveValue = { version: params.entry.version };
        await syncEntryToLatest(
            this.knex,
            this.entryTableManager.getTableName(),
            { tenant, modelId: model.modelId },
            se,
            latest => {
                latest.live = liveValue;
            }
        );

        return params.entry;
    }
}

export const SqlPublishEntry = PublishEntryStorageOperation.createImplementation({
    implementation: SqlPublishEntryImpl,
    dependencies: [KnexClient, EntryTableManager, ScopeTenant]
});
