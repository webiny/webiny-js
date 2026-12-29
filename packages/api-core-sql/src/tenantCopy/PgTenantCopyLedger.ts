import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantCopyLedger } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopyNotCurrentError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { CopiedRecordChange } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import { CoreTables } from "./abstractions.js";
import { KnexClient } from "~/feature/KnexClient/index.js";

/* Rows per call: a second at most. */
const CLEAR_BATCH = 20_000;

/* A postponed record isn't changed in any round. */
type CountedChange = Exclude<CopiedRecordChange, "postponed">;

/* The name that the summary has for each change. */
const COUNTED_AS = {
    added: "added",
    changed: "changed",
    deleted: "deleted",
    conflict: "conflicts"
} as const satisfies Record<CountedChange, string>;

class PgTenantCopyLedgerImpl implements TenantCopyLedger.Interface {
    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly tables: CoreTables.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async open(copyId: string) {
        await this.ensureTables();
        const { tenantCopies } = this.tables;
        const row = { tenant: this.scopeTenant.getId(), copyId, round: 0 };
        await tenantCopies.query().insert(row).onConflict("tenant").merge();
        return { hasMore: await this.clearPart() };
    }

    public async startRound(copyId: string): Promise<number> {
        await this.ensureTables();
        const tenant = this.scopeTenant.getId();
        const { tenantCopies } = this.tables;
        const [copy] = await tenantCopies
            .query()
            .where({ tenant, copyId })
            .increment("round", 1)
            .returning("round");
        if (!copy) {
            throw new TenantCopyNotCurrentError(tenant, copyId);
        }
        return copy.round;
    }

    public async summarise({
        round,
        maxConflicts
    }: Parameters<TenantCopyLedger.Interface["summarise"]>[0]): Promise<TenantCopyLedger.Summary> {
        await this.ensureTables();
        const { copiedRecords } = this.tables;
        const tenant = this.scopeTenant.getId();
        const counted: { kind: string; change: CountedChange; count: string }[] =
            await copiedRecords
                .query()
                .where({ tenant, changedIn: round })
                .whereNotNull("change")
                .groupBy("kind", "change")
                .select("kind", "change")
                .count({ count: "*" });
        const changes: TenantCopyLedger.Summary["changes"] = {};
        for (const { kind, change, count } of counted) {
            changes[kind] ??= { added: 0, changed: 0, deleted: 0, conflicts: 0 };
            changes[kind][COUNTED_AS[change]] = Number(count);
        }

        const inConflict = () => copiedRecords.query().where({ tenant }).whereNotNull("conflict");
        const [{ count }] = await inConflict().count({ count: "*" });
        const rows = await inConflict().orderBy(["kind", "key"]).limit(maxConflicts);
        const conflicts = rows.map(({ kind, key, conflict, conflictField }) => {
            return { kind, key, reason: conflict!, field: conflictField };
        });
        return { changes, conflictCount: Number(count), conflicts };
    }

    public async close(copyId: string) {
        await this.ensureTables();
        const tenant = this.scopeTenant.getId();
        const { tenantCopies } = this.tables;
        // First, so that no round can write while its fingerprints are deleted.
        await tenantCopies.query().where({ tenant, copyId }).delete();
        const other = await tenantCopies.query().where({ tenant }).first();
        return { hasMore: other ? false : await this.clearPart() };
    }

    /* Answers whether there can be more. */
    private async clearPart(): Promise<boolean> {
        const { name } = this.tables.copiedRecords;
        const result = await this.knex.client.raw<{ rowCount: number }>(
            `DELETE FROM ?? WHERE ctid = ANY(ARRAY(SELECT ctid FROM ?? WHERE tenant = ? LIMIT ?))`,
            [name, name, this.scopeTenant.getId(), CLEAR_BATCH]
        );
        return result.rowCount === CLEAR_BATCH;
    }

    private async ensureTables(): Promise<void> {
        await this.tables.tenantCopies.ensure();
        await this.tables.copiedRecords.ensure();
    }
}

export const PgTenantCopyLedger = TenantCopyLedger.createImplementation({
    implementation: PgTenantCopyLedgerImpl,
    dependencies: [KnexClient, CoreTables, ScopeTenant]
});
