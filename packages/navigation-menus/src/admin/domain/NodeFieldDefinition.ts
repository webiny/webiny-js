export interface NodeFieldOption {
    label: string;
    value: string;
}

export interface NodeFieldDefinition {
    fieldId: string;
    type: "text" | "longText" | "number" | "boolean" | "select" | "date";
    label: string;
    description?: string;
    renderer?: string;
    translatable: boolean;
    required: boolean;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    patternFlags?: string;
    min?: number;
    max?: number;
    options?: NodeFieldOption[];
}

export interface NodeFieldsData {
    fields: NodeFieldDefinition[];
    layout: string[][];
}
