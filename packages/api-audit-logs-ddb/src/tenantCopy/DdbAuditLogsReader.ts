import { AUDIT_LOGS } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { StoredAuditLog } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import type { AuditLogIdData } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import type { StoredAuditLogData } from "@webiny/api-audit-logs/domain/tenantCopy/index.js";
import { TenantDataPage } from "@webiny/api-core/domain/tenancy/TenantDataPage.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { DynamoDBClient } from "@webiny/db-dynamodb";
import { CompressionHandler } from "@webiny/utils/exports/api.js";
import { AuditLogsDdbConfig } from "~/abstractions/AuditLogsDdbConfig.js";
import { Storage } from "~/Storage.js";

/* Per page, when the content isn't read. DynamoDB still ends a page at 1 MB of logs. */
const IDS_PER_PAGE = 1000;

class DdbAuditLogsReaderImpl implements TenantDataReader.Interface<StoredAuditLogData> {
    public readonly kind = AUDIT_LOGS;
    private readonly storage: Storage;

    public constructor(
        db: DynamoDBClient.Interface,
        compressionHandler: CompressionHandler.Interface,
        scopeTenant: ScopeTenant.Interface,
        config?: AuditLogsDdbConfig.Interface
    ) {
        this.storage = new Storage({
            client: db.client,
            tableName: config?.tableName,
            compressionHandler,
            scopeTenant
        });
    }

    /* DynamoDB ends a page at 1 MB, so it doesn't need `maxBytes`. */
    public async read({
        after,
        limit,
        now
    }: TenantDataReader.Params): Promise<TenantDataReader.Page<StoredAuditLogData>> {
        const { logs, next } = await this.storage.listById({ after, limit });
        const records = logs.map(log => StoredAuditLog.from(log).toRecord(now));
        return TenantDataPage.empty<StoredAuditLogData>().withMore(records, next);
    }

    public async find({
        keys,
        now
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StoredAuditLogData>[]> {
        const logs = await this.storage.findByIds(keys);
        return logs.map(log => StoredAuditLog.from(log).toRecord(now));
    }

    public async readForCheck({
        after,
        now
    }: TenantDataReader.CheckParams): Promise<TenantDataReader.Page<AuditLogIdData>> {
        const { logs, next } = await this.storage.listIds({ after, limit: IDS_PER_PAGE });
        const records = logs.map(log => StoredAuditLog.toIdRecord(log, now));
        return TenantDataPage.empty<AuditLogIdData>().withMore(records, next);
    }
}

export const DdbAuditLogsReader = TenantDataReader.createImplementation({
    implementation: DdbAuditLogsReaderImpl,
    dependencies: [
        DynamoDBClient,
        CompressionHandler,
        ScopeTenant,
        [AuditLogsDdbConfig, { optional: true }]
    ]
});
