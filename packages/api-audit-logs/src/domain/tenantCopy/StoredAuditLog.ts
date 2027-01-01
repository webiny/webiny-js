import { Expiry } from "@webiny/api-core/domain/tenancy/Expiry.js";
import { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { AUDIT_LOGS } from "./auditLogsKind.js";
import type { IAuditLog } from "~/storage/types.js";

/* Plain JSON. */
export interface StoredAuditLogData extends Omit<IAuditLog, "createdOn" | "expiresAt"> {
    createdOn: string;
    expiresAt: string;
}

/* All that the check before a copy compares. */
export type AuditLogIdData = Pick<StoredAuditLogData, "id">;

/* An audit log as every storage hands it over to a copy. */
export class StoredAuditLog {
    private constructor(private readonly log: IAuditLog) {}

    static from(log: IAuditLog): StoredAuditLog {
        return new StoredAuditLog(log);
    }

    static fromData(data: StoredAuditLogData): StoredAuditLog {
        return new StoredAuditLog({
            ...data,
            createdOn: new Date(data.createdOn),
            expiresAt: new Date(data.expiresAt)
        });
    }

    /* The record of a log whose other values weren't read. */
    static toIdRecord(
        { id, expiresAt }: Pick<IAuditLog, "id" | "expiresAt">,
        now: Date
    ): TenantDataRecord<AuditLogIdData> {
        const skipped = Expiry.from(expiresAt).hasPassed(now);
        return TenantDataRecord.single(AUDIT_LOGS, id, { id }, { skipped });
    }

    toLog(): IAuditLog {
        return this.log;
    }

    toRecord(now: Date): TenantDataRecord<StoredAuditLogData> {
        const { id, createdOn, expiresAt } = this.log;
        const data = {
            ...this.log,
            createdOn: createdOn.toISOString(),
            expiresAt: expiresAt.toISOString()
        };
        // DynamoDB deletes expired logs in its own time, and SQL storages never do.
        const skipped = Expiry.from(expiresAt).hasPassed(now);
        return TenantDataRecord.single(AUDIT_LOGS, id, data, {
            skipped,
            expiresAt: data.expiresAt
        });
    }
}
