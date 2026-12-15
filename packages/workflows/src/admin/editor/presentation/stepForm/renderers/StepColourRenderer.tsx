import React, { useState } from "react";
import { ColorPicker } from "@webiny/admin-ui";
import { FormComponentErrorMessage } from "@webiny/admin-ui";
import { FormComponentLabel } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { StepColourRules } from "~/admin/editor/domain/StepColourRules.js";
import "../stepFormRendererNames.js";

// The hex box always starts with `#`; an empty box stays empty.
const normalizeHexInput = (text: string): string => {
    const trimmed = text.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
        return trimmed;
    }
    return `#${trimmed}`;
};

// Sentinel option value; it is never stored.
const CUSTOM_OPTION = "custom";

/*
 * Colour (R273, UI-2): a dropdown of ten preset swatches and a last "Custom" option. Custom shows an
 * admin-ui colour picker and a hex box. The field value is the raw text, so an unfinished hex stays in the field and shows its error.
 */
export const StepColourRenderer = createFieldRenderer<"workflowStepColour">(({ field }) => {
    const [customChosen, setCustomChosen] = useState(false);
    const value = typeof field.value === "string" ? field.value : "";
    const isCustom = customChosen || value.startsWith("#");
    const invalid = field.validation.isValid === false;
    // The picker shows the stored colour as it is; an empty field shows no colour.
    const pickerValue = value === "" ? undefined : value;
    const isPreset = StepColourRules.PALETTE.some(colour => colour.value === value);
    // A stored value that is neither a preset nor a hex shows no selection.
    let selectValue: string | undefined;
    if (isCustom) {
        selectValue = CUSTOM_OPTION;
    } else if (isPreset) {
        selectValue = value;
    }

    const onPickerChange = (picked: string) => {
        const upperCased = picked.toUpperCase();
        field.onChange(upperCased);
    };

    const onHexChange = (typed: string) => {
        const normalized = normalizeHexInput(typed);
        field.onChange(normalized);
    };

    const options = [
        ...StepColourRules.PALETTE.map(colour => ({
            label: colour.label,
            value: colour.value,
            separator: colour.label === "Ink",
            icon: <div className={"size-sm rounded-xs"} style={{ backgroundColor: colour.value }} />
        })),
        { label: "Custom", value: CUSTOM_OPTION }
    ];

    const onSelect = (selected: string) => {
        if (selected === CUSTOM_OPTION) {
            setCustomChosen(true);
            // Switching from a preset starts the custom colour empty.
            if (!value.startsWith("#")) {
                field.onChange("");
            }
            return;
        }
        setCustomChosen(false);
        field.onChange(selected);
    };

    return (
        <div className={"w-full"}>
            <FormComponentLabel
                text={field.label}
                required
                disabled={field.disabled}
                invalid={invalid}
            />
            <div role={"group"} aria-label={"Colour"} className={"flex flex-col gap-sm"}>
                <Select
                    aria-label={"Colour"}
                    options={options}
                    value={selectValue}
                    displayResetAction={false}
                    disabled={field.disabled}
                    validation={{ isValid: !invalid }}
                    onChange={onSelect}
                />
                {isCustom && (
                    <div className={"flex items-end gap-sm"}>
                        <ColorPicker
                            label={"Custom colour"}
                            value={pickerValue}
                            disabled={field.disabled}
                            onChangeComplete={onPickerChange}
                        />
                        <Input
                            label={"Hex colour"}
                            maxLength={7}
                            value={value.startsWith("#") ? value : ""}
                            disabled={field.disabled}
                            invalid={invalid}
                            onChange={onHexChange}
                        />
                    </div>
                )}
            </div>
            <FormComponentErrorMessage
                text={field.validation.message}
                invalid={invalid}
                disabled={field.disabled}
            />
        </div>
    );
});
