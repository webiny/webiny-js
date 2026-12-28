/* The keys of root's records about the copies of tenants, in the global key-value store. */
export class StorageCopyKeys {
    /* The collection of all turns, so they can be read without knowing which tenants have one. */
    static readonly TURNS = "tenantManager:storageCopyTurns";

    /* One turn per tenant that was ever copied. */
    static turn(tenantId: string): string {
        return `${StorageCopyKeys.TURNS}:${tenantId}`;
    }

    static copy(copyId: string): string {
        return `tenantManager:storageCopies:${copyId}`;
    }

    /* Where a running copy is. Saved after every batch, so it's kept apart from the copy's record. */
    static place(copyId: string): string {
        return `tenantManager:storageCopyPlaces:${copyId}`;
    }
}
