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
}

/* A kind of data a tenant has. The storage it's on reads it, and the storage it moves to writes it. */
export class TenantDataKind {
    private constructor(
        public readonly id: string,
        public readonly label: string,
        public readonly isOptional: boolean,
        private readonly after: TenantDataKind[],
        private readonly uniqueFields: TenantDataUniqueField[]
    ) {}

    static create(params: CreateParams): TenantDataKind {
        const { id, label, after = [], uniqueFields = [], isOptional = false } = params;
        return new TenantDataKind(id, label, isOptional, after, uniqueFields);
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
            const cursorsByValue = new Map<string, string[]>();
            const conflicts: TenantDataConflict[] = [];
            for (const { cursor, data } of records) {
                const value: string | null | undefined = data[field.name];
                if (value === null || value === undefined) {
                    conflicts.push(TenantDataConflict.missing(this, field, cursor));
                    continue;
                }
                const cursors = cursorsByValue.get(value) ?? [];
                cursors.push(cursor);
                cursorsByValue.set(value, cursors);
            }
            for (const [value, cursors] of cursorsByValue) {
                if (cursors.length > 1) {
                    conflicts.push(TenantDataConflict.shared(this, field, value, cursors));
                }
            }
            return conflicts;
        });
    }
}
