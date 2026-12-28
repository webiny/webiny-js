import type { SelectOptionDto } from "@webiny/admin-ui";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ValueInputKind } from "~/admin/domain/listQuery/ValueInputKind.js";
import { ConditionInput } from "~/admin/domain/listQuery/ConditionInput.js";
import type { FieldValidation } from "~/admin/presentation/FieldValidation.js";
import type { ConditionOption } from "./ConditionOption.js";
import { NotAvailableOption } from "./NotAvailableOption.js";

export interface ConditionValueVmInput {
    field: QueryField;
    row: QueryRow;
    error: string | null;
}

export type ConditionDateType = "date" | "dateTimeLocal";

export class ConditionValueVm {
    private constructor(
        private readonly field: QueryField,
        public readonly kind: ValueInputKind,
        private readonly input: unknown,
        private readonly error: string | null
    ) {}

    public static from(input: ConditionValueVmInput): ConditionValueVm {
        const { field, row, error } = input;
        const kind = ConditionInput.kindOf(field, row.operator);
        let value = row.input;
        if (value === undefined) {
            value = ConditionInput.fromValue(field, row.operator, row.value);
        }
        return new ConditionValueVm(field, kind, value, error);
    }

    public get validation(): FieldValidation | undefined {
        if (!this.error) {
            return undefined;
        }
        return { isValid: false, message: this.error };
    }

    public get note(): string | undefined {
        return this.field.note;
    }

    public get text(): string {
        return typeof this.input === "string" ? this.input : "";
    }

    public get texts(): string[] {
        if (!Array.isArray(this.input)) {
            return [];
        }
        return this.input.map(String);
    }

    public get choiceOptions(): SelectOptionDto[] {
        return NotAvailableOption.appendTo(this.fieldOptions, [this.text]);
    }

    public get choiceListOptions(): ConditionOption[] {
        const options = NotAvailableOption.appendTo(this.fieldOptions, this.texts);
        return options.map(option => ({ label: option.label, value: String(option.value) }));
    }

    public get pairFrom(): string {
        return this.texts[0] ?? "";
    }

    public get pairTo(): string {
        return this.texts[1] ?? "";
    }

    public get dateType(): ConditionDateType {
        return this.kind === "date" ? "date" : "dateTimeLocal";
    }

    // The picker throws on a date it cannot parse: such a kept value shows as text only.
    public get dateValue(): string | undefined {
        return this.dateParses ? this.text : undefined;
    }

    public get dateDescription(): string | undefined {
        if (this.text === "" || this.dateParses) {
            return undefined;
        }
        return NotAvailableOption.label(this.text);
    }

    private get dateParses(): boolean {
        return this.text !== "" && !Number.isNaN(Date.parse(this.text));
    }

    private get fieldOptions(): SelectOptionDto[] {
        const options = this.field.options ?? [];
        return options.map(option => ({ label: option.label, value: String(option.value) }));
    }
}
