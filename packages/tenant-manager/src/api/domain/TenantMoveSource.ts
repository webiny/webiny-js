interface MoveSource {
    type: string;
}

/* Whether a tenant can be moved away from a storage: nothing reads a tenant's data from SQLite. */
export class TenantMoveSource {
    private static readonly UNSUPPORTED_TYPE = "sqlite";

    private constructor(private readonly storage: MoveSource) {}

    static from(storage: MoveSource): TenantMoveSource {
        return new TenantMoveSource(storage);
    }

    isAccepted(): boolean {
        return this.storage.type !== TenantMoveSource.UNSUPPORTED_TYPE;
    }
}
