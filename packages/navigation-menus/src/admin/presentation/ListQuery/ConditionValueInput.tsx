import React from "react";
import { DatePicker } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { MultiAutoComplete } from "@webiny/admin-ui";
import { MultiSelect } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import type { ConditionValueVm } from "./ConditionValueVm.js";

const MAX_TEXT_LENGTH = 200;
const VALUE_LABEL = "Value";
const BOOLEAN_OPTIONS: SelectOptionDto[] = [
    { label: "Yes", value: "true" },
    { label: "No", value: "false" }
];

export interface ConditionValueInputProps {
    vm: ConditionValueVm;
    readOnly: boolean;
    onChange(input: unknown): void;
}

/** The value input for a field and operator; none for "is empty" / "is not empty". */
export const ConditionValueInput = ({ vm, readOnly, onChange }: ConditionValueInputProps) => {
    const validation = vm.validation;

    switch (vm.kind) {
        case "none":
            return null;
        case "number":
            return (
                <Input
                    label={VALUE_LABEL}
                    type={"number"}
                    value={vm.text}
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
                    value={vm.text}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string) => onChange(value)}
                />
            );
        case "choice":
            return (
                <Select
                    label={VALUE_LABEL}
                    displayResetAction={false}
                    options={vm.choiceOptions}
                    value={vm.text}
                    note={vm.note}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string) => onChange(value)}
                />
            );
        case "choiceList":
            return (
                <MultiSelect
                    label={VALUE_LABEL}
                    options={vm.choiceListOptions}
                    value={vm.texts}
                    note={vm.note}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string[]) => onChange(value)}
                />
            );
        case "textList":
        case "numberList":
            return (
                <MultiAutoComplete
                    label={VALUE_LABEL}
                    allowFreeInput={true}
                    uniqueValues={true}
                    options={[]}
                    values={vm.texts}
                    validation={validation}
                    disabled={readOnly}
                    onValuesChange={(values: string[]) => onChange(values)}
                />
            );
        case "numberPair":
            return (
                <div className={"flex gap-sm"}>
                    <Input
                        label={"From"}
                        type={"number"}
                        value={vm.pairFrom}
                        validation={validation}
                        disabled={readOnly}
                        onChange={(value: string) => onChange([value, vm.pairTo])}
                    />
                    <Input
                        label={"To"}
                        type={"number"}
                        value={vm.pairTo}
                        disabled={readOnly}
                        onChange={(value: string) => onChange([vm.pairFrom, value])}
                    />
                </div>
            );
        case "date":
        case "dateTime":
            return (
                <DatePicker
                    label={VALUE_LABEL}
                    type={vm.dateType}
                    value={vm.dateValue}
                    description={vm.dateDescription}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string | undefined) => onChange(value ?? "")}
                />
            );
        default:
            return (
                <Input
                    label={VALUE_LABEL}
                    value={vm.text}
                    maxLength={MAX_TEXT_LENGTH}
                    validation={validation}
                    disabled={readOnly}
                    onChange={(value: string) => onChange(value)}
                />
            );
    }
};
