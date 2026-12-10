import { createAbstraction } from "@webiny/feature/api";
import type { GenericRecord } from "@webiny/api/types.js";
import type { Grant } from "@webiny/oauth/api/index.js";
import type { AuditAction } from "~/types.js";

export interface OAuthAuditEntry {
    audit: AuditAction;
    message: string;
    content: GenericRecord;
}

/**
 * Records an audit log about a connection (an OAuth grant) in each of the tenants it concerns that
 * still exists and is enabled, so every tenant's admins see what happened to the connections
 * covering it; when none does, in the tenant of the request. Logged as the signed-in person, or as
 * the connection's user when nobody is signed in (its client, at the token or revoke endpoint).
 * Never fails what it records: a log that can't be written is reported to the logger.
 */
export interface IOAuthAuditRecorder {
    record(grant: Grant, tenantIds: string[], entry: OAuthAuditEntry): Promise<void>;
}

export const OAuthAuditRecorder = createAbstraction<IOAuthAuditRecorder>(
    "AuditLogs/OAuthAuditRecorder"
);

export namespace OAuthAuditRecorder {
    export type Interface = IOAuthAuditRecorder;
    export type Entry = OAuthAuditEntry;
}
