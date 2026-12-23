export type QueryFieldValueType = "text" | "number" | "boolean" | "date" | "dateOnly" | "choice";

export interface QueryFieldOption {
    label: string;
    value: string | number | boolean;
}

export interface QueryField {
    id: string;
    label: string;
    valueType: QueryFieldValueType;
    operators: string[];
    sortable: boolean;
    options?: QueryFieldOption[];
    note?: string;
    emptyOperators?: boolean;
}
