import { RefusedRecord } from "./RefusedRecord.js";
import type { TenantDataKind } from "./TenantDataKind.js";
import type { TenantDataUniqueField } from "./TenantDataKind.js";

/*
 * - `missing`: the record has no value.
 * - `shared`: these records have the same value.
 * - `taken`: another tenant's record has the value.
 */
type ConflictCase = "missing" | "shared" | "taken";

/* Why the storage a tenant moves to would refuse some of its records. */
export class TenantDataConflict {
    private constructor(
        public readonly kind: string,
        public readonly field: string,
        /* Their keys. */
        public readonly records: string[],
        public readonly message: string,
        private readonly conflictCase: ConflictCase
    ) {}

    static missing(
        kind: TenantDataKind,
        field: TenantDataUniqueField,
        record: string
    ): TenantDataConflict {
        const message = `one of the ${kind.label} has no ${field.name}: "${record}"`;
        return new TenantDataConflict(kind.id, field.name, [record], message, "missing");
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
        return new TenantDataConflict(kind.id, field.name, records, message, "shared");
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
        return new TenantDataConflict(kind.id, field.name, [record], message, "taken");
    }

    /* The records that can't be stored. Of the ones that share a value, the first one gets it. */
    refusedRecords(): RefusedRecord[] {
        const { field, records } = this;
        if (this.conflictCase === "missing") {
            return records.map(key => RefusedRecord.missing(key, field));
        }
        const refused = this.conflictCase === "shared" ? records.slice(1) : records;
        return refused.map(key => RefusedRecord.taken(key, field));
    }

    private static nameValue(field: TenantDataUniqueField, value: string): string {
        return field.isSecret ? field.name : `${field.name} "${value}"`;
    }
}
