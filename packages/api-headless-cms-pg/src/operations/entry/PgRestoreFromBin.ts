import { KnexClient } from "@webiny/api-core-sql";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { RestoreFromBinStorageOperation } from "@webiny/api-headless-cms/features/shared/storageOperations/entry/RestoreFromBinStorageOperation.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { SearchIndexer } from "~/features/search/abstractions.js";
import type { CmsEntryStorageOperationsRestoreFromBinParams } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { copyEntryLevelMeta } from "~/features/entries/entryQueries.js";
import { modelRef } from "~/features/entries/entryQueries.js";
import { patchAllEntryRevisions } from "~/features/entries/entryQueries.js";

class PgRestoreFromBinImpl implements RestoreFromBinStorageOperation.Interface {
    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly schema: PgSchema.Interface,
        private readonly indexer: SearchIndexer.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async execute<T extends CmsEntryValues>(
        model: CmsModel,
        params: CmsEntryStorageOperationsRestoreFromBinParams<T>
    ) {
        const tenant = this.scopeTenant.getId();
        await this.schema.ensure();
        const { entries } = this.schema.getTables();

        await this.knex.client.transaction(async trx => {
            await patchAllEntryRevisions(
                trx,
                entries,
                modelRef(tenant, model),
                params.entry.entryId,
                data => {
                    const target = data as unknown as Record<string, unknown>;
                    target["wbyDeleted"] = false;
                    target["binOriginalFolderId"] = null;
                    target["location"] = params.storageEntry.location ?? null;
                    copyEntryLevelMeta(
                        params.storageEntry as unknown as Record<string, unknown>,
                        target
                    );
                },
                { wby_deleted: false }
            );
            await this.indexer.syncEntries(trx, model, [params.entry.entryId]);
        });

        return params.entry;
    }
}

export const PgRestoreFromBin = RestoreFromBinStorageOperation.createImplementation({
    implementation: PgRestoreFromBinImpl,
    dependencies: [KnexClient, PgSchema, SearchIndexer, ScopeTenant]
});
