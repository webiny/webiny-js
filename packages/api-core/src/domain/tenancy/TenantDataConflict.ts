import type { TenantDataKind } from "./TenantDataKind.js";
import type { TenantDataUniqueField } from "./TenantDataKind.js";

/* Why the storage a tenant moves to would refuse some of its records. */
export class TenantDataConflict {
    private constructor(
        public readonly kind: string,
        public readonly field: string,
        /* The records' places in their kind: their ids. */
        public readonly records: string[],
        public readonly message: string
    ) {}

    static missing(
        kind: TenantDataKind,
        field: TenantDataUniqueField,
        record: string
    ): TenantDataConflict {
        const message = `one of the ${kind.label} has no ${field.name}: "${record}"`;
        return new TenantDataConflict(kind.id, field.name, [record], message);
    }

    static shared(
        kind: TenantDataKind,
        field: TenantDataUniqueField,
        value: string,
        records: string[]
    ): TenantDataConflict {
        const name = TenantDataConflict.nameValue(field, value);
        const ids = records.map(record => `"${record}"`).join(", ");
        const message = `${records.length} of the ${kind.label} have the same ${name}: ${ids}`;
        return new TenantDataConflict(kind.id, field.name, records, message);
    }

    /* Another tenant's data on the storage has it already. */
    static taken(
        kind: TenantDataKind,
        field: TenantDataUniqueField,
        value: string,
        record: string
    ): TenantDataConflict {
        const name = TenantDataConflict.nameValue(field, value);
        const message = `one of the ${kind.label} has the ${name}, which another tenant uses there: "${record}"`;
        return new TenantDataConflict(kind.id, field.name, [record], message);
    }

    private static nameValue(field: TenantDataUniqueField, value: string): string {
        return field.isSecret ? field.name : `${field.name} "${value}"`;
    }
}
