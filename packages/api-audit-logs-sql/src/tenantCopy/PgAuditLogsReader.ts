import { AUDIT_LOGS } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { StoredAuditLog } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import type { AuditLogIdData } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import type { StoredAuditLogData } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { TenantDataPage } from "@webiny/api-core/domain/tenancy/TenantDataPage.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataPageReader } from "@webiny/api-core/features/tenancy/TenantCopy/TenantDataPageReader.js";
import { KnexClient } from "@webiny/api-core-sql";
import { IndexOrderedQuery } from "@webiny/api-core-sql/query/IndexOrderedQuery.js";
import { CopiedAuditLogsTable } from "./abstractions.js";
import type { IAuditLogRow } from "~/AuditLogsTable.js";

/* Per page, when the content isn't read. */
const IDS_PER_PAGE = 1000;

type ListedRow = Pick<IAuditLogRow, "id" | "expiresAt">;

class PgAuditLogsReaderImpl implements TenantDataReader.Interface<StoredAuditLogData> {
    public readonly kind = AUDIT_LOGS;

    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly table: CopiedAuditLogsTable.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read({
        after,
        limit,
        maxBytes,
        now
    }: TenantDataReader.Params): Promise<TenantDataReader.Page<StoredAuditLogData>> {
        await this.table.ensure();
        const rows = await this.listRows(after, limit);
        const ids = rows.map(row => row.id);
        const pageReader = new TenantDataPageReader(ids => this.readLogs(ids, now));
        return pageReader.read({ cursors: ids, isLastPage: ids.length < limit, maxBytes });
    }

    public async find({
        keys,
        now
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StoredAuditLogData>[]> {
        await this.table.ensure();
        return this.readLogs(keys, now);
    }

    public async readForCheck({
        after,
        now
    }: TenantDataReader.CheckParams): Promise<TenantDataReader.Page<AuditLogIdData>> {
        await this.table.ensure();
        const rows = await this.listRows(after, IDS_PER_PAGE);
        const records = rows.map(({ id, expiresAt }) => {
            return StoredAuditLog.toIdRecord({ id, expiresAt: new Date(expiresAt) }, now);
        });
        const next = rows.length < IDS_PER_PAGE ? null : rows[rows.length - 1].id;
        return TenantDataPage.empty<AuditLogIdData>().withMore(records, next);
    }

    /*
     * Only the primary key has an order, and no index has the tenant. In the key's order, all pages
     * together go through the table once. Sorted, each page would.
     */
    private listRows(after: string | null, limit: number): Promise<ListedRow[]> {
        return new IndexOrderedQuery(this.knex.client).run(async trx => {
            const query = this.table.query(trx).where("tenant", this.scopeTenant.getId());
            if (after !== null) {
                query.where("id", ">", after);
            }
            const rows: ListedRow[] = await query
                .orderBy("id")
                .limit(limit)
                .select("id", "expiresAt");
            return rows;
        });
    }

    private async readLogs(ids: string[], now: Date) {
        const rows = await this.table.listByIds(ids, this.scopeTenant.getId());
        return rows.map(row => StoredAuditLog.from(this.table.toLog(row)).toRecord(now));
    }
}

export const PgAuditLogsReader = TenantDataReader.createImplementation({
    implementation: PgAuditLogsReaderImpl,
    dependencies: [KnexClient, CopiedAuditLogsTable, ScopeTenant]
});
