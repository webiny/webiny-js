import React from "react";
import { Alert, Button, Text } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/conditionErrors.js";
import { MAX_CONDITION_ROWS } from "~/admin/domain/listQuery/maxConditionRows.js";
import { ConditionRow } from "./ConditionRow.js";

const MUTED = "text-neutral-strong";

export interface ConditionBuilderProps {
    fields: QueryField[];
    rows: QueryRow[];
    errors: ConditionErrors;
    readOnly: boolean;
    /** Under "Add condition" ("Only fields the API can filter by are listed." on CMS). */
    note?: string;
    onAdd(): void;
    onRemove(key: string): void;
    onField(key: string, fieldId: string): void;
    onOperator(key: string, operator: string): void;
    onValue(key: string, input: unknown): void;
}

/** The condition rows of a list query, with "Add condition". */
export const ConditionBuilder = (props: ConditionBuilderProps) => {
    const canAdd =
        props.rows.length < MAX_CONDITION_ROWS &&
        props.fields.some(field => field.operators.length > 0);
    return (
        <div className={"flex flex-col gap-sm"}>
            {props.rows.map((row, index) => (
                <ConditionRow
                    key={row.key}
                    index={index}
                    row={row}
                    fields={props.fields}
                    error={props.errors.rows[row.key] ?? null}
                    readOnly={props.readOnly}
                    onRemove={props.onRemove}
                    onField={props.onField}
                    onOperator={props.onOperator}
                    onValue={props.onValue}
                />
            ))}
            {props.errors.block ? (
                <Alert type={"danger"} size={"sm"}>
                    {props.errors.block}
                </Alert>
            ) : null}
            <div>
                <Button
                    variant={"ghost"}
                    size={"sm"}
                    icon={<AddIcon />}
                    text={"Add condition"}
                    disabled={props.readOnly || !canAdd}
                    onClick={() => props.onAdd()}
                />
            </div>
            {props.note ? (
                <Text size={"sm"} className={MUTED}>
                    {props.note}
                </Text>
            ) : null}
        </div>
    );
};
