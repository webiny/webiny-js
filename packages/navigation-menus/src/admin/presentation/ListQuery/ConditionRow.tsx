import React from "react";
import { IconButton } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { ReactComponent as CloseIcon } from "@webiny/icons/close.svg";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { OperatorLabel } from "~/admin/domain/listQuery/OperatorLabel.js";
import { ConditionInput } from "~/admin/domain/listQuery/ConditionInput.js";
import { ConditionValueInput } from "./ConditionValueInput.js";
import { notAvailableOptions } from "./notAvailableOptions.js";

export interface ConditionRowProps {
    index: number;
    row: QueryRow;
    fields: QueryField[];
    error: string | null;
    /** A save refuses the row: its value is missing. */
    unfinished: boolean;
    readOnly: boolean;
    onRemove(key: string): void;
    onField(key: string, fieldId: string): void;
    onOperator(key: string, operator: string): void;
    onValue(key: string, input: unknown): void;
}

const operatorOptions = (field: QueryField): SelectOptionDto[] => {
    const operators = [...field.operators];
    if (field.emptyOperators && field.operators.includes("eq")) {
        operators.push("empty");
    }
    if (field.emptyOperators && field.operators.includes("not")) {
        operators.push("not_empty");
    }
    return operators.map(operator => ({
        label: OperatorLabel.of(field.valueType, operator),
        value: operator
    }));
};

/** One condition: Field, Operator, Value and remove. */
export const ConditionRow = (props: ConditionRowProps) => {
    const { row, readOnly } = props;
    const field = props.fields.find(item => item.id === row.fieldId) ?? null;
    const fieldItems = props.fields
        .filter(item => item.operators.length > 0)
        .map(item => ({ label: item.label, value: item.id }));
    const fieldOptions = notAvailableOptions(fieldItems, [row.fieldId]);

    const offered = field ? operatorOptions(field) : [];
    const valueType = field ? field.valueType : "text";
    const currentLabel = OperatorLabel.of(valueType, row.operator);
    const operatorItems = offered.map(item => ({ label: item.label, value: String(item.value) }));
    if (!operatorItems.some(item => item.value === row.operator)) {
        operatorItems.push({ label: `${currentLabel} (not available)`, value: row.operator });
    }

    const hasValueInput = field !== null && ConditionInput.kindOf(field, row.operator) !== "none";
    let operatorValidation;
    if (props.error && !hasValueInput) {
        operatorValidation = { isValid: false, message: props.error };
    }
    const rowError = hasValueInput && (props.unfinished || props.error !== null);

    return (
        <div
            role={"group"}
            aria-label={`Condition ${props.index + 1}`}
            className={"flex items-start gap-sm"}
        >
            <div className={"flex-1"}>
                <Select
                    label={"Field"}
                    displayResetAction={false}
                    options={fieldOptions}
                    value={row.fieldId}
                    disabled={readOnly}
                    onChange={(value: string) => props.onField(row.key, value)}
                />
            </div>
            <div className={"flex-1"}>
                <Select
                    label={"Operator"}
                    displayResetAction={false}
                    options={operatorItems}
                    value={row.operator}
                    validation={operatorValidation}
                    disabled={readOnly || field === null}
                    onChange={(value: string) => props.onOperator(row.key, value)}
                />
            </div>
            <div className={"flex-1"} data-row-error={rowError ? "" : undefined}>
                {field ? (
                    <ConditionValueInput
                        field={field}
                        row={row}
                        error={props.error}
                        readOnly={readOnly}
                        onChange={input => props.onValue(row.key, input)}
                    />
                ) : (
                    <Input label={"Value"} value={JSON.stringify(row.value)} disabled={true} />
                )}
            </div>
            <IconButton
                icon={<CloseIcon />}
                variant={"ghost"}
                size={"sm"}
                aria-label={"Remove condition"}
                disabled={readOnly}
                onClick={() => props.onRemove(row.key)}
            />
        </div>
    );
};
