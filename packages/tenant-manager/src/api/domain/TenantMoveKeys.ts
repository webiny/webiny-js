/* The keys of root's records about the moves of tenants, in the global key-value store. */
export class TenantMoveKeys {
    /* The collection of all turns, so they can be read without knowing which tenants have one. */
    static readonly TURNS = "tenantManager:tenantMoveTurns";

    /* One turn per tenant that was ever moved. */
    static turn(tenantId: string): string {
        return `${TenantMoveKeys.TURNS}:${tenantId}`;
    }

    static move(moveId: string): string {
        return `tenantManager:tenantMoves:${moveId}`;
    }
}
