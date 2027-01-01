const RECORD_TYPES = ["ADMIN_USER", "ROLE", "TEAM", "API_KEY"] as const;

type CoreRecordType = (typeof RECORD_TYPES)[number];

/*
 * The partition of a tenant's own record, `T#<tenant>`, or of one of its core records:
 * `T#<tenant>#ROLE#<id>`.
 */
export class CorePartitionKey {
    private constructor(private readonly value: string) {}

    static tenant(id: string): CorePartitionKey {
        return new CorePartitionKey(`T#${id}`);
    }

    static user(tenant: string, id: string): CorePartitionKey {
        return CorePartitionKey.record(tenant, "ADMIN_USER", id);
    }

    static role(tenant: string, id: string): CorePartitionKey {
        return CorePartitionKey.record(tenant, "ROLE", id);
    }

    static team(tenant: string, id: string): CorePartitionKey {
        return CorePartitionKey.record(tenant, "TEAM", id);
    }

    static apiKey(tenant: string, id: string): CorePartitionKey {
        return CorePartitionKey.record(tenant, "API_KEY", id);
    }

    /* `null` when it isn't the key of the tenant or one of its core records. */
    static parse(tenant: string, value: string): CorePartitionKey | null {
        const isKnown =
            value === CorePartitionKey.tenant(tenant).toString() ||
            RECORD_TYPES.some(type => {
                return value.startsWith(CorePartitionKey.record(tenant, type, "").toString());
            });
        return isKnown ? new CorePartitionKey(value) : null;
    }

    private static record(tenant: string, type: CoreRecordType, id: string): CorePartitionKey {
        return new CorePartitionKey(`${CorePartitionKey.tenant(tenant)}#${type}#${id}`);
    }

    toString(): string {
        return this.value;
    }
}
