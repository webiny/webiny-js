/* The partition of all of a tenant's audit logs: `T#<tenant>#AUDIT_LOG`. The indexes have their own. */
export class AuditLogsPartitionKey {
    private constructor(private readonly tenant: string) {}

    static from(tenant: string): AuditLogsPartitionKey {
        return new AuditLogsPartitionKey(tenant);
    }

    toString(): string {
        return `T#${this.tenant}#AUDIT_LOG`;
    }
}
