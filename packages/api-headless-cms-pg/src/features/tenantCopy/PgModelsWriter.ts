import type { Knex } from "knex";
import { RefusedRecord } from "@webiny/api-core/domain/tenancy/RefusedRecord.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CopiedRecords } from "@webiny/api-core-sql";
import { KnexClient } from "@webiny/api-core-sql";
import { PgTenantDataWriter } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { ReadContentsOptions } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { RecordUse } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { StoreMode } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import { ModelApiNames } from "@webiny/api-headless-cms/domain/contentModel/ModelApiNames.js";
import { CMS_MODELS } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { ModelCache } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import type { StorageCmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ModelSchemaManager } from "@webiny/api-headless-cms-sql/features/modelSchemaManager/abstractions.js";
import { TableNameResolver } from "@webiny/api-headless-cms-sql/features/tableNameResolver/abstractions.js";
import { modelToRow } from "@webiny/api-headless-cms-sql/operations/model/mappers.js";
import { rowToModel } from "@webiny/api-headless-cms-sql/operations/model/mappers.js";
import type { IModelRow } from "@webiny/api-headless-cms-sql/operations/model/types.js";
import type { IEntryRow } from "~/domain/EntryRow.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { ChangedModelsSync } from "./abstractions.js";

interface ApiNamesHolder {
    modelId: string;
    names: ModelApiNames;
}

class PgModelsWriterImpl
    extends PgTenantDataWriter<StorageCmsModel>
    implements TenantDataWriter.Interface<StorageCmsModel>
{
    public override readonly kind = CMS_MODELS;
    private readonly table: string;

    public constructor(
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface,
        tableNameResolver: TableNameResolver.Interface,
        private readonly schemaManager: ModelSchemaManager.Interface,
        private readonly schema: PgSchema.Interface,
        private readonly modelCache: ModelCache.Interface,
        private readonly changedModelsSync: ChangedModelsSync.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        super(knex, copied);
        this.table = tableNameResolver.resolve("models");
    }

    public override async clear(): Promise<TenantDataWriter.ClearResult> {
        const result = await super.clear();
        this.modelCache.clear();
        return result;
    }

    public override async write(
        params: TenantDataWriter.WriteParams<StorageCmsModel>
    ): Promise<void> {
        await super.write(params);
        this.modelCache.clear();
    }

    public override async catchUp(
        params: TenantDataWriter.CatchUpParams<StorageCmsModel>
    ): Promise<void> {
        await super.catchUp(params);
        this.modelCache.clear();
    }

    /* The models that have their API names here. One that is gone there makes room for the new one. */
    public async findNeeded(records: TenantDataRecord<StorageCmsModel>[]): Promise<string[]> {
        await this.ensureTables();
        const holders = await this.listNameHolders(this.knex.client, records);
        return holders.map(({ modelId }) => modelId);
    }

    /* The entries that are here already have the search rows of the model as it was, or none. */
    public followUp(
        params: TenantDataWriter.FollowUpParams
    ): Promise<TenantDataWriter.FollowUpResult> {
        return this.changedModelsSync.runPart(params);
    }

    protected override async ensureTables(): Promise<void> {
        await this.schemaManager.ensure(this.table);
        await this.schema.ensure();
    }

    protected override async clearPart(): Promise<boolean> {
        await this.queryOwn().delete();
        return false;
    }

    protected override async count(): Promise<number> {
        const [{ count }] = await this.queryOwn().count({ count: "*" });
        return Number(count);
    }

    protected override async prepare(): Promise<void> {}

    protected override toContent(model: StorageCmsModel): unknown {
        return rowToModel(modelToRow(model, this.scopeTenant.getId()));
    }

    protected override async readContents(
        keys: string[],
        { db, lock }: ReadContentsOptions
    ): Promise<Map<string, unknown>> {
        const query = this.queryOwn(db).whereIn("modelId", keys).orderBy("modelId");
        if (lock) {
            query.forUpdate();
        }
        const rows: IModelRow[] = await query;
        return new Map(rows.map(row => [row.modelId, rowToModel(row)]));
    }

    protected override async store(
        trx: Knex.Transaction,
        models: StorageCmsModel[],
        _prepared: void,
        mode: StoreMode
    ): Promise<void> {
        if (models.length > 0) {
            const tenant = this.scopeTenant.getId();
            const rows = models.map(model => modelToRow(model, tenant));
            const insert = trx<IModelRow>(this.table).insert(rows);
            await (mode === "add" ? insert : insert.onConflict(["tenant", "modelId"]).merge());
        }
    }

    protected override async delete(trx: Knex.Transaction, keys: string[]): Promise<void> {
        await this.queryOwn(trx).whereIn("modelId", keys).delete();
    }

    /*
     * No index enforces it, and two models with the same API name would break the tenant's GraphQL schema.
     * A model that has the name here already keeps it.
     */
    protected override async findTaken(
        trx: Knex.Transaction,
        records: TenantDataRecord<StorageCmsModel>[],
        replacedKeys: Set<string>
    ): Promise<RefusedRecord[]> {
        const holders = await this.listNameHolders(trx, records);
        const staying = holders.filter(({ modelId }) => !replacedKeys.has(modelId));
        return records.flatMap(({ key, data }) => {
            const own = holders.find(({ modelId }) => modelId === key);
            const taken = ModelApiNames.from(data).listTaken(staying.map(({ names }) => names));
            return taken
                .filter(field => !own?.names.includes(data[field]))
                .map(field => RefusedRecord.takenForNow(key, field));
        });
    }

    /* Its entries there are deleted by now, so these were added or changed here. */
    protected override async findUses(trx: Knex.Transaction, keys: string[]): Promise<RecordUse[]> {
        const modelIds: string[] = await trx<IEntryRow>(this.schema.getTables().entries)
            .where({ tenant: this.scopeTenant.getId() })
            .whereIn("model_id", keys)
            .distinct("model_id")
            .pluck("model_id");
        return modelIds.map(key => ({ key, by: null }));
    }

    private async listNameHolders(
        db: Knex,
        records: TenantDataRecord<StorageCmsModel>[]
    ): Promise<ApiNamesHolder[]> {
        const names = records.flatMap(({ data }) => ModelApiNames.from(data).toList());
        const rows: IModelRow[] = await this.queryOwn(db).where(query => {
            query.whereIn("singularApiName", names).orWhereIn("pluralApiName", names);
        });
        return rows.map(row => ({ modelId: row.modelId, names: ModelApiNames.from(row) }));
    }

    private queryOwn(db: Knex = this.knex.client) {
        return db<IModelRow>(this.table).where({ tenant: this.scopeTenant.getId() });
    }
}

export const PgModelsWriter = TenantDataWriter.createImplementation({
    implementation: PgModelsWriterImpl,
    dependencies: [
        KnexClient,
        CopiedRecords,
        TableNameResolver,
        ModelSchemaManager,
        PgSchema,
        ModelCache,
        ChangedModelsSync,
        ScopeTenant
    ]
});
