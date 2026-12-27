import { KnexClient } from "@webiny/api-core-sql";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CMS_MODELS } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { ModelCache } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import type { StorageCmsModel } from "@webiny/api-headless-cms/types/index.js";
import { ModelSchemaManager } from "~/features/modelSchemaManager/abstractions.js";
import { TableNameResolver } from "~/features/tableNameResolver/abstractions.js";
import { modelToRow } from "~/operations/model/mappers.js";

class SqlModelsWriterImpl implements TenantDataWriter.Interface<StorageCmsModel> {
    public readonly kind = CMS_MODELS;
    private readonly table: string;

    public constructor(
        private readonly knex: KnexClient.Interface,
        tableNameResolver: TableNameResolver.Interface,
        private readonly schemaManager: ModelSchemaManager.Interface,
        private readonly modelCache: ModelCache.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        this.table = tableNameResolver.resolve("models");
    }

    public async clear(): Promise<TenantDataWriter.ClearResult> {
        await this.schemaManager.ensure(this.table);
        await this.knex.client(this.table).where("tenant", this.scopeTenant.getId()).delete();
        this.modelCache.clear();
        return { hasMore: false };
    }

    public async write(records: TenantDataWriter.Record<StorageCmsModel>[]): Promise<void> {
        const tenant = this.scopeTenant.getId();
        await this.schemaManager.ensure(this.table);
        await this.knex
            .client(this.table)
            .insert(records.map(record => modelToRow(record.data, tenant)))
            .onConflict(["tenant", "modelId"])
            .merge();
        this.modelCache.clear();
    }

    public async count(): Promise<TenantDataWriter.CountResult> {
        await this.schemaManager.ensure(this.table);
        const [{ count }] = await this.knex
            .client(this.table)
            .where("tenant", this.scopeTenant.getId())
            .count({ count: "*" });
        return { counts: { [this.kind.id]: Number(count) }, next: null };
    }
}

export const SqlModelsWriter = TenantDataWriter.createImplementation({
    implementation: SqlModelsWriterImpl,
    dependencies: [KnexClient, TableNameResolver, ModelSchemaManager, ModelCache, ScopeTenant]
});
