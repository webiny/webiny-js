import type { TenantDataKind } from "./TenantDataKind.js";

interface CreateParams {
    kind: TenantDataKind;
    type: string;
    source: number;
    target: number;
}

/* A copy has more or fewer items of a type than the tenant. */
export class TenantDataDifference {
    private constructor(
        public readonly kind: string,
        /* The model of the entries, or the kind itself. */
        public readonly type: string,
        public readonly source: number,
        public readonly target: number,
        public readonly message: string
    ) {}

    static create({ kind, type, source, target }: CreateParams): TenantDataDifference {
        const items = type === kind.id ? kind.label : `${kind.label} of "${type}"`;
        const message = `${items}: ${source} in the tenant, ${target} in the copy`;
        return new TenantDataDifference(kind.id, type, source, target, message);
    }
}
