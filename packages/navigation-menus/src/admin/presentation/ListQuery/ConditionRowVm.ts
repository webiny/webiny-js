import type { SelectOptionDto } from "@webiny/admin-ui";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { OperatorLabel } from "~/admin/domain/listQuery/OperatorLabel.js";
import { ConditionInput } from "~/admin/domain/listQuery/ConditionInput.js";
import { ConditionValueVm } from "./ConditionValueVm.js";
import type { ConditionValueOption } from "./ConditionValueVm.js";
import type { ConditionValueValidation } from "./ConditionValueVm.js";
import { notAvailableOptions } from "./notAvailableOptions.js";

/** What `ConditionRowVm` is built from. */
export interface ConditionRowVmInput {
    index: number;
    row: QueryRow;
    fields: QueryField[];
    error: string | null;
    /** A save refuses the row: its value is missing. */
    unfinished: boolean;
}

/** One condition row as its Field, Operator and Value inputs show it. */
export class ConditionRowVm {
    private static readonly NOT_AVAILABLE_TEXT = "(not available)";

    private constructor(
        private readonly input: ConditionRowVmInput,
        /** The row's field; null when the fields do not describe it. */
        private readonly field: QueryField | null
    ) {}

    public static from(input: ConditionRowVmInput): ConditionRowVm {
        const field = input.fields.find(item => item.id === input.row.fieldId) ?? null;
        return new ConditionRowVm(input, field);
    }

    public get key(): string {
        return this.input.row.key;
    }

    public get label(): string {
        return `Condition ${this.input.index + 1}`;
    }

    public get fieldId(): string {
        return this.input.row.fieldId;
    }

    public get operator(): string {
        return this.input.row.operator;
    }

    /** The fields that take an operator, plus the row's field when they cannot show it. */
    public get fieldOptions(): SelectOptionDto[] {
        const items = this.input.fields
            .filter(item => item.operators.length > 0)
            .map(item => ({ label: item.label, value: item.id }));
        return notAvailableOptions(items, [this.input.row.fieldId]);
    }

    /** The field's operators, plus the row's operator as "(not available)" when it is not one. */
    public get operatorOptions(): ConditionValueOption[] {
        const items = this.offeredOperators.map(operator => ({
            label: OperatorLabel.of(this.valueType, operator),
            value: operator
        }));
        const operator = this.input.row.operator;
        if (!items.some(item => item.value === operator)) {
            const label = OperatorLabel.of(this.valueType, operator);
            items.push({ label: `${label} ${ConditionRowVm.NOT_AVAILABLE_TEXT}`, value: operator });
        }
        return items;
    }

    /** The row's error on the Operator input, when the row has no value input to show it. */
    public get operatorValidation(): ConditionValueValidation | undefined {
        if (!this.input.error || this.hasValueInput) {
            return undefined;
        }
        return { isValid: false, message: this.input.error };
    }

    /** No field, no operator to pick. */
    public get operatorLocked(): boolean {
        return this.field === null;
    }

    /** The value input marks the row as refused or failed. */
    public get rowError(): boolean {
        return this.hasValueInput && (this.input.unfinished || this.input.error !== null);
    }

    /** The value input; null when the fields do not describe the row's field. */
    public get value(): ConditionValueVm | null {
        if (!this.field) {
            return null;
        }
        return ConditionValueVm.from({
            field: this.field,
            row: this.input.row,
            error: this.input.error
        });
    }

    /** The stored value shown in a disabled input while the row's field is unknown. */
    public get storedValueText(): string {
        return JSON.stringify(this.input.row.value);
    }

    private get hasValueInput(): boolean {
        if (!this.field) {
            return false;
        }
        return ConditionInput.kindOf(this.field, this.input.row.operator) !== "none";
    }

    private get valueType(): QueryField["valueType"] {
        return this.field ? this.field.valueType : "text";
    }

    private get offeredOperators(): string[] {
        const field = this.field;
        if (!field) {
            return [];
        }
        const operators = [...field.operators];
        if (field.emptyOperators && field.operators.includes("eq")) {
            operators.push("empty");
        }
        if (field.emptyOperators && field.operators.includes("not")) {
            operators.push("not_empty");
        }
        return operators;
    }
}
