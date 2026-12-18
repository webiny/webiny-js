import React from "react";
import { useState } from "react";
import { ColorPicker } from "@webiny/admin-ui";
import { FormComponentErrorMessage } from "@webiny/admin-ui";
import { FormComponentLabel } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { createFieldRenderer } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import { StepColourRules } from "~/admin/editor/domain/StepColourRules.js";
import "../stepFormRendererNames.js";

const normalizeHexInput = (text: string): string => {
    const trimmed = text.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
        return trimmed;
    }
    return `#${trimmed}`;
};

const CUSTOM_OPTION = "custom";

export const StepColourRenderer = createFieldRenderer<"workflowStepColour">(({ field }) => {
    const [customChosen, setCustomChosen] = useState(false);
    const value = typeof field.value === "string" ? field.value : "";
    const isCustom = customChosen || value.startsWith("#");
    const invalid = field.validation.isValid === false;
    const pickerValue = value === "" ? undefined : value;
    const isPreset = StepColourRules.PALETTE.some(colour => colour.value === value);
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
