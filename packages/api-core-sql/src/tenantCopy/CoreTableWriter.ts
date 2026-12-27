import type { TenantDataKind } from "@webiny/api-core/domain/tenancy/TenantDataKind.js";
import type { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import type { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { CoreRecord } from "~/CoreTable.js";
import type { CoreTable } from "~/CoreTable.js";

const INSERT_BATCH = 100;

/* Writes the copied records of one core table. A tenant has few of them, so they're deleted at once. */
export abstract class CoreTableWriter<
    TRecord extends CoreRecord
> implements TenantDataWriter.Interface<TRecord> {
    public abstract readonly kind: TenantDataKind;

    protected constructor(
        private readonly table: CoreTable<TRecord, any>,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async clear(): Promise<TenantDataWriter.ClearResult> {
        await this.table.ensure();
        await this.table.query().where("tenant", this.scopeTenant.getId()).delete();
        return { hasMore: false };
    }

    public async write(records: TenantDataWriter.Record<TRecord>[]): Promise<void> {
        const tenant = this.scopeTenant.getId();
        await this.table.ensure();
        const rows = records.map(({ data }) => this.table.toRow({ ...data, tenant }));
        for (let start = 0; start < rows.length; start += INSERT_BATCH) {
            const batch = rows.slice(start, start + INSERT_BATCH);
            await this.table.query().insert(batch).onConflict(["tenant", "id"]).merge();
        }
    }

    public async count(): Promise<TenantDataWriter.CountResult> {
        await this.table.ensure();
        const [{ count }] = await this.table
            .query()
            .where("tenant", this.scopeTenant.getId())
            .count({ count: "*" });
        return { counts: { [this.kind.id]: Number(count) }, next: null };
    }
}
