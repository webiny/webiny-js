import { BaseError } from "@webiny/feature/admin";

/*
 * Audit log errors, with the same codes as the API's (`@webiny/api-audit-logs` `domain/errors.ts`,
 * and api-core's `NotAuthorizedError`). An error the API returns arrives as a `GatewayError` with
 * one of these codes: the classes describe its type, and `error.is(code)` recognizes it.
 */

export class AuditLogsNotAuthorizedError extends BaseError<Record<string, any> | undefined> {
    override readonly code = "Security/Identity/NotAuthorized" as const;

    public constructor(message?: string) {
        super({
            message: message || "Not authorized!"
        });
    }
}

export class AuditLogPersistenceError extends BaseError {
    override readonly code = "AuditLogs/AuditLog/PersistenceError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}
