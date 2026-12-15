import React from "react";
import { IconButton } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { ReactComponent as CloseIcon } from "@webiny/icons/close.svg";
import type { ConditionRowVm } from "./ConditionRowVm.js";
import { ConditionValueInput } from "./ConditionValueInput.js";

export interface ConditionRowProps {
    vm: ConditionRowVm;
    readOnly: boolean;
    onRemove(key: string): void;
    onField(key: string, fieldId: string): void;
    onOperator(key: string, operator: string): void;
    onValue(key: string, input: unknown): void;
}

/** One condition: Field, Operator, Value and remove. */
export const ConditionRow = (props: ConditionRowProps) => {
    const { vm, readOnly } = props;
    const value = vm.value;

    return (
        <div role={"group"} aria-label={vm.label} className={"flex items-start gap-sm"}>
            <div className={"flex-1"}>
                <Select
                    label={"Field"}
                    displayResetAction={false}
                    options={vm.fieldOptions}
                    value={vm.fieldId}
                    disabled={readOnly}
                    onChange={(fieldId: string) => props.onField(vm.key, fieldId)}
                />
            </div>
            <div className={"flex-1"}>
                <Select
                    label={"Operator"}
                    displayResetAction={false}
                    options={vm.operatorOptions}
                    value={vm.operator}
                    validation={vm.operatorValidation}
                    disabled={readOnly || vm.operatorLocked}
                    onChange={(operator: string) => props.onOperator(vm.key, operator)}
                />
            </div>
            <div className={"flex-1"} data-row-error={vm.rowError ? "" : undefined}>
                {value ? (
                    <ConditionValueInput
                        vm={value}
                        readOnly={readOnly}
                        onChange={input => props.onValue(vm.key, input)}
                    />
                ) : (
                    <Input label={"Value"} value={vm.storedValueText} disabled={true} />
                )}
            </div>
            <IconButton
                icon={<CloseIcon />}
                variant={"ghost"}
                size={"sm"}
                aria-label={"Remove condition"}
                disabled={readOnly}
                onClick={() => props.onRemove(vm.key)}
            />
        </div>
    );
};
