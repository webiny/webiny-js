import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import type { ConditionErrors } from "~/admin/domain/listQuery/ConditionErrors.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import { ConditionBuilderVm } from "./ConditionBuilderVm.js";
import { ConditionRow } from "./ConditionRow.js";

const MUTED = "text-neutral-strong";

export interface ConditionBuilderProps {
    fields: QueryField[];
    rows: QueryRow[];
    /** The keys of the rows a save refuses (`ListQueryState.unfinished`). */
    unfinished: string[];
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
    const vm = ConditionBuilderVm.from(props);
    const addButton = (
        <Button
            variant={"ghost"}
            size={"sm"}
            icon={<AddIcon />}
            text={"Add condition"}
            disabled={vm.addDisabled}
            onClick={() => props.onAdd()}
        />
    );
    return (
        <div className={"flex flex-col gap-sm"}>
            {vm.rows.map(row => (
                <ConditionRow
                    key={row.key}
                    vm={row}
                    readOnly={props.readOnly}
                    onRemove={props.onRemove}
                    onField={props.onField}
                    onOperator={props.onOperator}
                    onValue={props.onValue}
                />
            ))}
            {vm.blockError ? (
                <Alert type={"danger"} size={"sm"}>
                    {vm.blockError}
                </Alert>
            ) : null}
            <div>
                {vm.capReason ? (
                    <DisabledWithReason reason={vm.capReason}>{addButton}</DisabledWithReason>
                ) : (
                    addButton
                )}
            </div>
            {props.note ? (
                <Text size={"sm"} className={MUTED}>
                    {props.note}
                </Text>
            ) : null}
        </div>
    );
};
