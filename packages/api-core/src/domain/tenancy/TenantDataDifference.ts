import type { TenantDataKind } from "./TenantDataKind.js";

/* How a copy differs from what was copied. */
export class TenantDataDifference {
    private constructor(
        public readonly kind: string,
        /* `null` when it isn't about one record. */
        public readonly key: string | null,
        public readonly message: string
    ) {}

    static missing(kind: TenantDataKind, key: string): TenantDataDifference {
        const message = `one of the ${kind.label} is missing in the copy: "${key}"`;
        return new TenantDataDifference(kind.id, key, message);
    }

    static changed(kind: TenantDataKind, key: string): TenantDataDifference {
        const message = `one of the ${kind.label} has other content in the copy: "${key}"`;
        return new TenantDataDifference(kind.id, key, message);
    }

    /* The copy has more or fewer records than were written there. */
    static count(kind: TenantDataKind, written: number, found: number): TenantDataDifference {
        const message = `${kind.label}: ${written} were copied, ${found} are in the copy`;
        return new TenantDataDifference(kind.id, null, message);
    }
}
