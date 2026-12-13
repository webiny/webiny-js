import React from "react";
import { SegmentedControl } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { ListQueryMode } from "./ListQueryMode.js";

const RAW_ONLY_TEXT = "This rule can only be edited in Raw.";

export interface FilterModeSwitchProps {
    mode: ListQueryMode;
    /** True while the stored `where` cannot be shown as conditions. */
    conditionsDisabled: boolean;
    readOnly: boolean;
    onChange(mode: ListQueryMode): void;
}

/** "Filter mode": Conditions / Raw, in both list forms. */
export const FilterModeSwitch = (props: FilterModeSwitchProps) => {
    const items = [
        {
            id: "conditions",
            label: "Conditions",
            value: "conditions",
            disabled: props.conditionsDisabled
        },
        { id: "raw", label: "Raw", value: "raw" }
    ];
    return (
        <div className={"flex flex-col gap-xs"}>
            <SegmentedControl
                label={"Filter mode"}
                items={items}
                value={props.mode}
                disabled={props.readOnly}
                onChange={(value: string) => props.onChange(value === "raw" ? "raw" : "conditions")}
            />
            {props.conditionsDisabled ? <Text size={"sm"}>{RAW_ONLY_TEXT}</Text> : null}
        </div>
    );
};
