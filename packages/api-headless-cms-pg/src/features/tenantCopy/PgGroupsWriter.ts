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
import { CMS_GROUPS } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { CmsGroup } from "@webiny/api-headless-cms/types/index.js";
import { GroupSchemaManager } from "@webiny/api-headless-cms-sql/features/groupSchemaManager/abstractions.js";
import { TableNameResolver } from "@webiny/api-headless-cms-sql/features/tableNameResolver/abstractions.js";
import { groupToRow } from "@webiny/api-headless-cms-sql/operations/group/mappers.js";
import { rowToGroup } from "@webiny/api-headless-cms-sql/operations/group/mappers.js";
import type { IGroupRow } from "@webiny/api-headless-cms-sql/operations/group/types.js";

class PgGroupsWriterImpl
    extends PgTenantDataWriter<CmsGroup>
    implements TenantDataWriter.Interface<CmsGroup>
{
    public override readonly kind = CMS_GROUPS;
    private readonly table: string;
    private readonly modelsTable: string;

    public constructor(
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface,
        tableNameResolver: TableNameResolver.Interface,
        private readonly schemaManager: GroupSchemaManager.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        super(knex, copied);
        this.table = tableNameResolver.resolve("groups");
        this.modelsTable = tableNameResolver.resolve("models");
    }

    /* The groups that have their slugs here. One that is gone there makes room for the new one. */
    public async findNeeded(records: TenantDataRecord<CmsGroup>[]): Promise<string[]> {
        await this.ensureTables();
        const holders = await this.listSlugHolders(this.knex.client, records);
        return holders.map(({ id }) => id);
    }

    protected override ensureTables(): Promise<void> {
        return this.schemaManager.ensure(this.table);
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

    protected override toContent(group: CmsGroup): unknown {
        return rowToGroup(groupToRow(group, this.scopeTenant.getId()));
    }

    protected override async readContents(
        keys: string[],
        { db, lock }: ReadContentsOptions
    ): Promise<Map<string, unknown>> {
        const query = this.queryOwn(db).whereIn("id", keys).orderBy("id");
        if (lock) {
            query.forUpdate();
        }
        const rows: IGroupRow[] = await query;
        return new Map(rows.map(row => [row.id, rowToGroup(row)]));
    }

    protected override async store(
        trx: Knex.Transaction,
        groups: CmsGroup[],
        _prepared: void,
        mode: StoreMode
    ): Promise<void> {
        if (groups.length > 0) {
            const tenant = this.scopeTenant.getId();
            const rows = groups.map(group => groupToRow(group, tenant));
            const insert = trx<IGroupRow>(this.table).insert(rows);
            await (mode === "add" ? insert : insert.onConflict(["tenant", "id"]).merge());
        }
    }

    protected override async delete(trx: Knex.Transaction, keys: string[]): Promise<void> {
        await this.queryOwn(trx).whereIn("id", keys).delete();
    }

    /*
     * No index enforces it, and the models name their group by its slug. A group that has the slug here
     * already keeps it, also when the old storage has two groups with the same one.
     */
    protected override async findTaken(
        trx: Knex.Transaction,
        records: TenantDataRecord<CmsGroup>[],
        replacedKeys: Set<string>
    ): Promise<RefusedRecord[]> {
        const holders = await this.listSlugHolders(trx, records);
        const refused = records.filter(({ key, data }) => {
            const ids = holders.filter(({ slug }) => slug === data.slug).map(({ id }) => id);
            return !ids.includes(key) && ids.some(id => !replacedKeys.has(id));
        });
        return refused.map(({ key }) => RefusedRecord.takenForNow(key, "slug"));
    }

    /*
     * A model that was added here can be in a group that was deleted there. It names the group by its
     * slug, so it needs none of these when another group has that slug, here or in the batch: one that was
     * deleted and created again has a new id.
     */
    protected override async findUses(
        trx: Knex.Transaction,
        keys: string[],
        _batchKeys: string[],
        records: TenantDataRecord<CmsGroup>[]
    ): Promise<RecordUse[]> {
        const tenant = this.scopeTenant.getId();
        const { table, modelsTable } = this;
        const usedIds: string[] = await trx(`${table} as gone`)
            .where("gone.tenant", tenant)
            .whereIn("gone.id", keys)
            .whereNotIn(
                "gone.slug",
                records.map(({ data }) => data.slug)
            )
            .whereExists(query => {
                query
                    .select(trx.raw("1"))
                    .from(`${modelsTable} as model`)
                    .where("model.tenant", tenant)
                    .whereRaw("?? = ??", ["model.group", "gone.slug"]);
            })
            .whereNotExists(query => {
                query
                    .select(trx.raw("1"))
                    .from(`${table} as kept`)
                    .where("kept.tenant", tenant)
                    .whereNotIn("kept.id", keys)
                    .whereRaw("?? = ??", ["kept.slug", "gone.slug"]);
            })
            .pluck("gone.id");
        return usedIds.map(key => ({ key, by: null }));
    }

    private async listSlugHolders(
        db: Knex,
        records: TenantDataRecord<CmsGroup>[]
    ): Promise<Pick<IGroupRow, "id" | "slug">[]> {
        const slugs = records.map(({ data }) => data.slug);
        return this.queryOwn(db).whereIn("slug", slugs).select("id", "slug");
    }

    private queryOwn(db: Knex = this.knex.client) {
        return db<IGroupRow>(this.table).where({ tenant: this.scopeTenant.getId() });
    }
}

export const PgGroupsWriter = TenantDataWriter.createImplementation({
    implementation: PgGroupsWriterImpl,
    dependencies: [KnexClient, CopiedRecords, TableNameResolver, GroupSchemaManager, ScopeTenant]
});
