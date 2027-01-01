import type { Knex } from "knex";
import { AUDIT_LOGS } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { StoredAuditLog } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import type { StoredAuditLogData } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { RefusedRecord } from "@webiny/api-core/domain/tenancy/RefusedRecord.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantCopyRecordTakenError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CopiedRecords } from "@webiny/api-core-sql";
import { KnexClient } from "@webiny/api-core-sql";
import { PgTenantDataWriter } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { ReadContentsOptions } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { StoreMode } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import { CopiedAuditLogsTable } from "./abstractions.js";

const INSERT_BATCH = 100;
/* Many, because every part reads the table until it has found them. */
const CLEAR_BATCH = 20_000;

class PgAuditLogsWriterImpl
    extends PgTenantDataWriter<StoredAuditLogData>
    implements TenantDataWriter.Interface<StoredAuditLogData>
{
    public override readonly kind = AUDIT_LOGS;

    public constructor(
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface,
        private readonly table: CopiedAuditLogsTable.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        super(knex, copied);
    }

    protected override ensureTables(): Promise<void> {
        return this.table.ensure();
    }

    protected override async clearPart(): Promise<boolean> {
        const result = await this.knex.client.raw<{ rowCount: number }>(
            `DELETE FROM ?? WHERE ctid = ANY(ARRAY(SELECT ctid FROM ?? WHERE tenant = ? LIMIT ?))`,
            [this.table.name, this.table.name, this.scopeTenant.getId(), CLEAR_BATCH]
        );
        return result.rowCount === CLEAR_BATCH;
    }

    protected override async count(): Promise<number> {
        const [{ count }] = await this.table
            .query()
            .where({ tenant: this.scopeTenant.getId() })
            .count({ count: "*" });
        return Number(count);
    }

    protected override async prepare(): Promise<void> {}

    protected override toContent(data: StoredAuditLogData): unknown {
        return this.table.toLog(this.toRow(data));
    }

    protected override async readContents(
        keys: string[],
        options: ReadContentsOptions
    ): Promise<Map<string, unknown>> {
        const rows = await this.table.listByIds(keys, this.scopeTenant.getId(), options);
        return new Map(rows.map(row => [row.id, this.table.toLog(row)]));
    }

    protected override async store(
        trx: Knex.Transaction,
        records: StoredAuditLogData[],
        _prepared: void,
        mode: StoreMode
    ): Promise<void> {
        const tenant = this.scopeTenant.getId();
        const rows = records.map(data => this.toRow(data));
        for (let start = 0; start < rows.length; start += INSERT_BATCH) {
            const batch = rows.slice(start, start + INSERT_BATCH);
            const insert = this.table.query(trx).insert(batch);
            if (mode === "add") {
                await insert;
                continue;
            }
            const stored = await insert
                .onConflict("id")
                .merge()
                .where(`${this.table.name}.tenant`, tenant)
                .returning("id");
            // An id is unique in the whole table, and another tenant's log is never replaced.
            if (stored.length < batch.length) {
                throw new TenantCopyRecordTakenError(this.kind, "id");
            }
        }
    }

    protected override async delete(trx: Knex.Transaction, keys: string[]): Promise<void> {
        const tenant = this.scopeTenant.getId();
        await this.table.query(trx).whereIn("id", keys).where({ tenant }).delete();
    }

    protected override async findTaken(
        trx: Knex.Transaction,
        records: TenantDataRecord<StoredAuditLogData>[]
    ): Promise<RefusedRecord[]> {
        const ids = await this.table.listIdsOfOthers(
            records.map(record => record.key),
            this.scopeTenant.getId(),
            trx
        );
        return ids.map(key => RefusedRecord.taken(key, "id"));
    }

    private toRow(data: StoredAuditLogData) {
        const log = StoredAuditLog.fromData(data).toLog();
        return this.table.toRow({ ...log, tenant: this.scopeTenant.getId() });
    }
}

export const PgAuditLogsWriter = TenantDataWriter.createImplementation({
    implementation: PgAuditLogsWriterImpl,
    dependencies: [KnexClient, CopiedRecords, CopiedAuditLogsTable, ScopeTenant]
});
