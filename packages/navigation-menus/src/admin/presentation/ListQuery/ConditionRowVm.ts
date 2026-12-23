import type { SelectOptionDto } from "@webiny/admin-ui";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { OperatorLabel } from "~/admin/domain/listQuery/OperatorLabel.js";
import { ConditionInput } from "~/admin/domain/listQuery/ConditionInput.js";
import { ConditionValueVm } from "./ConditionValueVm.js";
import type { FieldValidation } from "~/admin/presentation/FieldValidation.js";
import type { ConditionOption } from "./ConditionOption.js";
import { NotAvailableOption } from "./NotAvailableOption.js";

export interface ConditionRowVmInput {
    index: number;
    row: QueryRow;
    fields: QueryField[];
    error: string | null;
    unfinished: boolean;
}

export class ConditionRowVm {
    private constructor(
        private readonly input: ConditionRowVmInput,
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

    public get fieldOptions(): SelectOptionDto[] {
        const items = this.input.fields
            .filter(item => item.operators.length > 0)
            .map(item => ({ label: item.label, value: item.id }));
        const fieldId = this.input.row.fieldId;
        return NotAvailableOption.appendTo(items, [fieldId]);
    }

    public get operatorOptions(): ConditionOption[] {
        const items = this.offeredOperators.map(operator => ({
            label: OperatorLabel.of(this.valueType, operator),
            value: operator
        }));
        const operator = this.input.row.operator;
        if (!items.some(item => item.value === operator)) {
            const label = OperatorLabel.of(this.valueType, operator);
            const notAvailable = NotAvailableOption.label(label);
            items.push({ label: notAvailable, value: operator });
        }
        return items;
    }

    public get operatorValidation(): FieldValidation | undefined {
        if (!this.input.error || this.hasValueInput) {
            return undefined;
        }
        return { isValid: false, message: this.input.error };
    }

    public get operatorLocked(): boolean {
        return this.field === null;
    }

    public get rowError(): boolean {
        return this.hasValueInput && (this.input.unfinished || this.input.error !== null);
    }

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
