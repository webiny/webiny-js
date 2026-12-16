export type NodeFieldType = "text" | "longText" | "number" | "boolean" | "select" | "date";

export interface NodeFieldOption {
    label: string;
    value: string;
}

export interface NodeFieldDefinition {
    fieldId: string;
    type: NodeFieldType;
    label: string;
    description?: string;
    renderer?: string;
    translatable: boolean;
    required: boolean;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    /** Flags of the RegExp the pattern came from. */
    patternFlags?: string;
    min?: number;
    max?: number;
    options?: NodeFieldOption[];
}

export interface NodeFieldIssue {
    fieldId: string;
    message: string;
}

export interface INodeFieldValidation {
    required(): INodeFieldValidation;
    minLength(length: number): INodeFieldValidation;
    maxLength(length: number): INodeFieldValidation;
    pattern(regex: RegExp | string): INodeFieldValidation;
    min(value: number): INodeFieldValidation;
    max(value: number): INodeFieldValidation;
}

export interface INodeFieldChain {
    label(text: string): INodeFieldChain;
    description(text: string): INodeFieldChain;
    renderer(name: string): INodeFieldChain;
    translatable(value?: boolean): INodeFieldChain;
    options(list: NodeFieldOption[]): INodeFieldChain;
    validation(build: (v: INodeFieldValidation) => INodeFieldValidation): INodeFieldChain;
}

export interface INodeFieldStart {
    type(type: NodeFieldType): INodeFieldChain;
}

export interface INodeFieldsBuilder {
    add(fieldId: string, define: (field: INodeFieldStart) => INodeFieldChain): void;
    layout(rows: string[][]): void;
}
