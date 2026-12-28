interface MoveTargetSource {
    type: string;
    retired: boolean;
}

/* Why a storage takes no tenants from other storages. */
export type MoveTargetRefusal = "retired" | "notSupported";

/* Whether an installed tenant can be moved to a storage: to any Postgres that isn't retired. */
export class TenantMoveTarget {
    private static readonly SUPPORTED_TYPE = "postgres";

    private constructor(private readonly storage: MoveTargetSource) {}

    static from(storage: MoveTargetSource): TenantMoveTarget {
        return new TenantMoveTarget(storage);
    }

    /* `null` when it takes them. */
    getRefusal(): MoveTargetRefusal | null {
        if (this.storage.type !== TenantMoveTarget.SUPPORTED_TYPE) {
            return "notSupported";
        }
        return this.storage.retired ? "retired" : null;
    }

    isAccepted(): boolean {
        return this.getRefusal() === null;
    }
}
