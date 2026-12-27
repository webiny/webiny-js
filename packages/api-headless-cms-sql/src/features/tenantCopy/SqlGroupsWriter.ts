import { KnexClient } from "@webiny/api-core-sql";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CMS_GROUPS } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { CmsGroup } from "@webiny/api-headless-cms/types/index.js";
import { GroupSchemaManager } from "~/features/groupSchemaManager/abstractions.js";
import { TableNameResolver } from "~/features/tableNameResolver/abstractions.js";
import { groupToRow } from "~/operations/group/mappers.js";

class SqlGroupsWriterImpl implements TenantDataWriter.Interface<CmsGroup> {
    public readonly kind = CMS_GROUPS;
    private readonly table: string;

    public constructor(
        private readonly knex: KnexClient.Interface,
        tableNameResolver: TableNameResolver.Interface,
        private readonly schemaManager: GroupSchemaManager.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        this.table = tableNameResolver.resolve("groups");
    }

    public async clear(): Promise<TenantDataWriter.ClearResult> {
        await this.schemaManager.ensure(this.table);
        await this.knex.client(this.table).where("tenant", this.scopeTenant.getId()).delete();
        return { hasMore: false };
    }

    public async write(records: TenantDataWriter.Record<CmsGroup>[]): Promise<void> {
        const tenant = this.scopeTenant.getId();
        await this.schemaManager.ensure(this.table);
        await this.knex
            .client(this.table)
            .insert(records.map(record => groupToRow(record.data, tenant)))
            .onConflict(["tenant", "id"])
            .merge();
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

export const SqlGroupsWriter = TenantDataWriter.createImplementation({
    implementation: SqlGroupsWriterImpl,
    dependencies: [KnexClient, TableNameResolver, GroupSchemaManager, ScopeTenant]
});
