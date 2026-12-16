export type QueryFieldValueType = "text" | "number" | "boolean" | "date" | "dateOnly" | "choice";

export interface QueryFieldOption {
    label: string;
    value: string | number | boolean;
}

/** A field a list query can filter on, as `describeNodeType` returns it plus the admin's own flags. */
export interface QueryField {
    id: string;
    label: string;
    valueType: QueryFieldValueType;
    /** Server operators: `eq`, `not`, `in`, `contains`, ... */
    operators: string[];
    sortable: boolean;
    options?: QueryFieldOption[];
    /** Shown under the value input (the bridge folder field). */
    note?: string;
    /** Offers "is empty" (with `eq`) and "is not empty" (with `not`), written as `null`. */
    emptyOperators?: boolean;
}
