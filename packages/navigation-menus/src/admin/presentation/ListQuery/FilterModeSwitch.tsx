import React from "react";
import { SegmentedControl } from "@webiny/admin-ui";
import type { ListQueryMode } from "./ListQueryMode.js";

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
        <SegmentedControl
            label={"Filter mode"}
            items={items}
            value={props.mode}
            disabled={props.readOnly}
            onChange={(value: string) => props.onChange(value === "raw" ? "raw" : "conditions")}
        />
    );
};
