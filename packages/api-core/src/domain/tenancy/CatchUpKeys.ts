/* The keys of root's records about tenants that catch up, in the global key-value store. */
export class CatchUpKeys {
    /* Names the copy of the tenant's current move. */
    static current(tenantId: string): string {
        return `tenancy:catchUp:${tenantId}`;
    }

    /* Each move has its own, so that a late call of an earlier move can't change a later one's. */
    static progress(copyId: string): string {
        return `tenancy:catchUpProgress:${copyId}`;
    }

    /* The collection of what waits in one move. A later move of the tenant has waits of its own. */
    static waits(copyId: string): string {
        return `tenancy:catchUpWaits:${copyId}`;
    }

    static wait(copyId: string, workId: string): string {
        return `${CatchUpKeys.waits(copyId)}:${workId}`;
    }
}
