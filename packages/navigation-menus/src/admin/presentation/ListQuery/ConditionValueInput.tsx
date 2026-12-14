import React from "react";
import { DatePicker } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { MultiAutoComplete } from "@webiny/admin-ui";
import { MultiSelect } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { toInputValue } from "~/admin/domain/listQuery/conditionValue.js";
import { valueInputKind } from "~/admin/domain/listQuery/valueInputKind.js";
import { notAvailableOptions } from "./notAvailableOptions.js";

const MAX_TEXT_LENGTH = 200;
const VALUE_LABEL = "Value";
const NOT_AVAILABLE_TEXT = "(not available)";
const BOOLEAN_OPTIONS: SelectOptionDto[] = [
    { label: "Yes", value: "true" },
    { label: "No", value: "false" }
];

export interface ConditionValueInputProps {
    field: QueryField;
    row: QueryRow;
    error: string | null;
    readOnly: boolean;
    onChange(input: unknown): void;
}

const asText = (value: unknown): string => (typeof value === "string" ? value : "");

const asTexts = (value: unknown): string[] => {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.map(String);
};

const fieldOptions = (field: QueryField): SelectOptionDto[] => {
    const options = field.options ?? [];
    return options.map(option => ({ label: option.label, value: String(option.value) }));
};

/** The value input for a field and operator; none for "is empty" / "is not empty". */
export const ConditionValueInput = ({
    field,
    row,
    error,
    readOnly,
    onChange
}: ConditionValueInputProps) => {
    const kind = valueInputKind(field, row.operator);
    let input = row.input;
    if (input === undefined) {
        input = toInputValue(field, row.operator, row.value);
    }
    const validation = error ? { isValid: false, message: error } : undefined;

    switch (kind) {
        case "none":
            return null;
        case "number":
            return (
                <Input
                    label={VALUE_LABEL}
                    type={"number"}
                    value={asText(input)}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string) => onChange(value)}
                />
            );
        case "boolean":
            return (
                <Select
                    label={VALUE_LABEL}
                    displayResetAction={false}
                    options={BOOLEAN_OPTIONS}
                    value={asText(input)}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string) => onChange(value)}
                />
            );
        case "choice": {
            const text = asText(input);
            const options = notAvailableOptions(fieldOptions(field), [text]);
            return (
                <Select
                    label={VALUE_LABEL}
                    displayResetAction={false}
                    options={options}
                    value={text}
                    note={field.note}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string) => onChange(value)}
                />
            );
        }
        case "choiceList": {
            const values = asTexts(input);
            const options = notAvailableOptions(fieldOptions(field), values);
            const items = options.map(option => ({
                label: option.label,
                value: String(option.value)
            }));
            return (
                <MultiSelect
                    label={VALUE_LABEL}
                    options={items}
                    value={values}
                    note={field.note}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string[]) => onChange(value)}
                />
            );
        }
        case "textList":
        case "numberList":
            return (
                <MultiAutoComplete
                    label={VALUE_LABEL}
                    allowFreeInput={true}
                    uniqueValues={true}
                    options={[]}
                    values={asTexts(input)}
                    validation={validation}
                    disabled={readOnly}
                    onValuesChange={(values: string[]) => onChange(values)}
                />
            );
        case "numberPair": {
            const pair = asTexts(input);
            const from = pair[0] ?? "";
            const to = pair[1] ?? "";
            return (
                <div className={"flex gap-sm"}>
                    <Input
                        label={"From"}
                        type={"number"}
                        value={from}
                        validation={validation}
                        disabled={readOnly}
                        onChange={(value: string) => onChange([value, to])}
                    />
                    <Input
                        label={"To"}
                        type={"number"}
                        value={to}
                        disabled={readOnly}
                        onChange={(value: string) => onChange([from, value])}
                    />
                </div>
            );
        }
        case "date":
        case "dateTime": {
            // The picker throws on a date it cannot parse: such a kept value shows as text only.
            const text = asText(input);
            const parses = text !== "" && !Number.isNaN(Date.parse(text));
            const kept = text !== "" && !parses ? `${text} ${NOT_AVAILABLE_TEXT}` : undefined;
            return (
                <DatePicker
                    label={VALUE_LABEL}
                    type={kind === "date" ? "date" : "dateTimeLocal"}
                    value={parses ? text : undefined}
                    description={kept}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string | undefined) => onChange(value ?? "")}
                />
            );
        }
        default:
            return (
                <Input
                    label={VALUE_LABEL}
                    value={asText(input)}
                    maxLength={MAX_TEXT_LENGTH}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string) => onChange(value)}
                />
            );
    }
};
