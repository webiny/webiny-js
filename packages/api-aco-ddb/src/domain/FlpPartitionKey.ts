/* The partition of one folder's permissions in the main table: `T#<tenant>#FLP#<id>`. */
export class FlpPartitionKey {
    private constructor(
        private readonly tenant: string,
        public readonly id: string
    ) {}

    static from(tenant: string, id: string): FlpPartitionKey {
        return new FlpPartitionKey(tenant, id);
    }

    /* `null` when it isn't the key of this tenant's folder permissions. */
    static parse(tenant: string, value: string): FlpPartitionKey | null {
        const prefix = FlpPartitionKey.from(tenant, "").toString();
        return value.startsWith(prefix)
            ? FlpPartitionKey.from(tenant, value.slice(prefix.length))
            : null;
    }

    toString(): string {
        return `T#${this.tenant}#FLP#${this.id}`;
    }
}
