import { AUDIT_LOGS } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import type { AuditLogIdData } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { TenantDataConflict } from "@webiny/api-core/domain/tenancy/TenantDataConflict.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataConflictFinder } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CopiedAuditLogsTable } from "./abstractions.js";

/* An id is unique in the whole table. Within a tenant it is on every storage. */
class PgAuditLogConflictFinderImpl implements TenantDataConflictFinder.Interface<AuditLogIdData> {
    public readonly kind = AUDIT_LOGS;

    public constructor(
        private readonly table: CopiedAuditLogsTable.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async find(
        records: TenantDataConflictFinder.Record<AuditLogIdData>[]
    ): Promise<TenantDataConflict[]> {
        await this.table.ensure();
        const ids: string[] = await this.table
            .query()
            .whereIn(
                "id",
                records.map(record => record.data.id)
            )
            .whereNot("tenant", this.scopeTenant.getId())
            .pluck("id");
        return ids.map(id => TenantDataConflict.taken(this.kind, { name: "id" }, id, id));
    }
}

export const PgAuditLogConflictFinder = TenantDataConflictFinder.createImplementation({
    implementation: PgAuditLogConflictFinderImpl,
    dependencies: [CopiedAuditLogsTable, ScopeTenant]
});
