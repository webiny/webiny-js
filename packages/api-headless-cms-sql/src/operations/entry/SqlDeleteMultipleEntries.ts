import type { Knex } from "knex";
import type { CmsEntryStorageOperationsDeleteEntriesParams } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { DeleteMultipleEntriesStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/DeleteMultipleEntriesStorageOperation.js";
import { KnexClient } from "@webiny/api-core-sql";
import { EntryTableManager } from "~/features/entryTableManager/abstractions.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { parseIdentifier } from "@webiny/utils";
import type { IEntryRow } from "./types.js";
import { createModelEntryQuery } from "./queryHelpers.js";

class SqlDeleteMultipleEntriesImpl implements DeleteMultipleEntriesStorageOperation.Interface {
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

    async execute(model: CmsModel, params: CmsEntryStorageOperationsDeleteEntriesParams) {
        const tenant = this.scopeTenant.getId();

        await this.entryTableManager.ensureTable();

        const entryIds = params.entries.map(id => parseIdentifier(id).id);

        await this.modelQuery(tenant, model).whereIn("entryId", entryIds).delete();
    }
}

export const SqlDeleteMultipleEntries = DeleteMultipleEntriesStorageOperation.createImplementation({
    implementation: SqlDeleteMultipleEntriesImpl,
    dependencies: [KnexClient, EntryTableManager, ScopeTenant]
});
