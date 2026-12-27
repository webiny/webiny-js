import { AUDIT_LOGS } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { StoredAuditLog } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import type { StoredAuditLogData } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { KnexClient } from "@webiny/api-core-sql";
import { CopiedAuditLogsTable } from "./abstractions.js";

const INSERT_BATCH = 100;
/* Many, because every part reads the table until it has found them. */
const CLEAR_BATCH = 20_000;

class PgAuditLogsWriterImpl implements TenantDataWriter.Interface<StoredAuditLogData> {
    public readonly kind = AUDIT_LOGS;

    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly table: CopiedAuditLogsTable.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async clear(): Promise<TenantDataWriter.ClearResult> {
        await this.table.ensure();
        const result = await this.knex.client.raw<{ rowCount: number }>(
            `DELETE FROM ?? WHERE ctid = ANY(ARRAY(SELECT ctid FROM ?? WHERE tenant = ? LIMIT ?))`,
            [this.table.name, this.table.name, this.scopeTenant.getId(), CLEAR_BATCH]
        );
        return { hasMore: result.rowCount === CLEAR_BATCH };
    }

    public async write(records: TenantDataWriter.Record<StoredAuditLogData>[]): Promise<void> {
        const tenant = this.scopeTenant.getId();
        await this.table.ensure();
        const rows = records.map(({ data }) => {
            const log = StoredAuditLog.fromData(data).toLog();
            return this.table.toRow({ ...log, tenant });
        });
        const ids = rows.map(row => row.id);
        await this.knex.client.transaction(async trx => {
            // An id is unique in the whole table: the insert fails if it's another tenant's.
            await this.table.query(trx).whereIn("id", ids).where({ tenant }).delete();
            await trx.batchInsert(this.table.name, rows, INSERT_BATCH);
        });
    }

    public async count({
        now
    }: TenantDataWriter.CountParams): Promise<TenantDataWriter.CountResult> {
        await this.table.ensure();
        const count = await this.table.countLive(this.scopeTenant.getId(), now);
        return { counts: { [this.kind.id]: count }, next: null };
    }
}

export const PgAuditLogsWriter = TenantDataWriter.createImplementation({
    implementation: PgAuditLogsWriterImpl,
    dependencies: [KnexClient, CopiedAuditLogsTable, ScopeTenant]
});
