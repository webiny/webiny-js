import { TenantDataConflict } from "./TenantDataConflict.js";
import type { TenantDataRecord } from "./TenantDataRecord.js";

export interface TenantDataUniqueField {
    name: string;
    /* Its value never goes into a message. */
    isSecret?: boolean;
}

interface CreateParams {
    id: string;
    /* Plural, for messages: "content entries". */
    label: string;
    /* The kinds that must be copied before this one. */
    after?: TenantDataKind[];
    /*
     * Fields that every record must have, with a value no other record of the tenant has. SQL storages
     * enforce it and DynamoDB doesn't.
     */
    uniqueFields?: TenantDataUniqueField[];
    /* A storage that can't read it has none of it, so a tenant can still move away from there. */
    isOptional?: boolean;
    /*
     * It decides who can sign in, and what they can do. A move compares it once more right before the
     * tenant is switched, so nobody gets back access that was taken away during the copy.
     */
    decidesAccess?: boolean;
}

/* A kind of data a tenant has. The storage it's on reads it, and the storage it moves to writes it. */
export class TenantDataKind {
    private constructor(
        public readonly id: string,
        public readonly label: string,
        public readonly isOptional: boolean,
        public readonly decidesAccess: boolean,
        private readonly after: TenantDataKind[],
        private readonly uniqueFields: TenantDataUniqueField[]
    ) {}

    static create(params: CreateParams): TenantDataKind {
        const { id, label, after = [], uniqueFields = [] } = params;
        const { isOptional = false, decidesAccess = false } = params;
        return new TenantDataKind(id, label, isOptional, decidesAccess, after, uniqueFields);
    }

    equals(other: TenantDataKind): boolean {
        return this.id === other.id;
    }

    comesAfter(other: TenantDataKind): boolean {
        return this.after.some(kind => kind.equals(other));
    }

    hasUniqueFields(): boolean {
        return this.uniqueFields.length > 0;
    }

    /* The records that miss a unique field, or share its value. `records` are all of the tenant's. */
    findConflicts(records: TenantDataRecord<any>[]): TenantDataConflict[] {
        return this.uniqueFields.flatMap(field => {
            const keysByValue = new Map<string, string[]>();
            const conflicts: TenantDataConflict[] = [];
            for (const { key, data } of records) {
                const value: string | null | undefined = data[field.name];
                if (value === null || value === undefined) {
                    conflicts.push(TenantDataConflict.missing(this, field, key));
                    continue;
                }
                const keys = keysByValue.get(value) ?? [];
                keys.push(key);
                keysByValue.set(value, keys);
            }
            for (const [value, keys] of keysByValue) {
                if (keys.length > 1) {
                    conflicts.push(TenantDataConflict.shared(this, field, value, keys));
                }
            }
            return conflicts;
        });
    }
}
