import React from "react";
import { useState } from "react";
import { AutoComplete } from "@webiny/admin-ui";
import type { IconElement } from "@webiny/admin-ui";
import { Alert } from "@webiny/admin-ui";
import type { PickerOption } from "./PickerOption.js";
import { PickerOptions } from "./PickerOptions.js";
import type { PickerFieldIcon } from "./PickerFieldIcon.js";
import type { PickerSize } from "./PickerSize.js";
import { PickerFieldIconView } from "./PickerFieldIconView.js";
import { PickerOptionIconView } from "./PickerOptionIconView.js";
import { PICKER_ANY_VALUE } from "./pickerTexts.js";
import { PickerOptionRow } from "./PickerOptionRow.js";
import { useSinglePickerRemountKey } from "./useSinglePickerRemountKey.js";
import { usePickerFocusRestore } from "./usePickerFocusRestore.js";
import { usePickerSearchReset } from "./usePickerSearchReset.js";

export interface WorkflowPickerProps {
    value: string | null;
    selected: PickerOption | null;
    options: PickerOption[];
    onSearch(search: string): void;
    onChange(id: string | null): void;
    placeholder: string;
    disabled: boolean;
    error: string | null;
    label: string;
    description?: string;
    required?: boolean;
    anyLabel?: string | null;
    anyAsValue?: boolean;
    icon?: PickerFieldIcon;
    clearable?: boolean;
    size?: PickerSize;
}

export const WorkflowPicker = (props: WorkflowPickerProps) => {
    const { value, selected, options, onSearch, onChange, placeholder, disabled, error } = props;
    const anyLabel = props.anyLabel ?? null;
    const icon = props.icon ?? "search";
    const clearable = props.clearable ?? true;
    const anyAsValue = props.anyAsValue ?? false;
    const [query, setQuery] = useState("");

    const pickerOptions = PickerOptions.from(options);
    const limited = pickerOptions.limit();
    const ids = value === null ? [] : [value];
    const chosen = pickerOptions.resolve(ids, selected ? [selected] : []);
    const commandOptions = PickerOptions.commandOptions(
        chosen,
        limited.options,
        limited.hasMore,
        query,
        anyLabel
    );
    const emptyMessage = PickerOptions.emptyMessage(query);
    const validation = error === null ? undefined : { isValid: false, message: error };
    const warning = chosen.length > 0 ? chosen[0].warning : null;
    const remountKey = useSinglePickerRemountKey(chosen);
    const focusRestore = usePickerFocusRestore(remountKey);
    usePickerSearchReset(remountKey, query, () => {
        setQuery("");
        onSearch("");
    });

    let startIcon: IconElement | undefined = undefined;
    if (icon !== "none") {
        startIcon = <PickerFieldIconView name={icon} />;
    }
    const chosenOption = chosen.length > 0 ? chosen[0] : null;
    if (chosenOption !== null && chosenOption.muted && chosenOption.icon !== null) {
        startIcon = <PickerOptionIconView name={chosenOption.icon} muted={true} />;
    }

    let shownPlaceholder = placeholder;
    if (anyLabel !== null) {
        shownPlaceholder = anyLabel;
    }

    let shownValue: string | undefined = value ?? undefined;
    if (value === null && anyLabel !== null && anyAsValue) {
        shownValue = PICKER_ANY_VALUE;
    }

    const handleOpenChange = (open: boolean) => {
        if (!open && query !== "") {
            setQuery("");
            onSearch("");
        }
    };

    const handleSearch = (search: string) => {
        setQuery(search);
        onSearch(search);
    };

    const handleChange = (id: string) => {
        if (query !== "") {
            setQuery("");
            onSearch("");
        }
        if (id === "" || id === PICKER_ANY_VALUE) {
            onChange(null);
            return;
        }
        onChange(id);
    };

    return (
        <div className={"w-full"} {...focusRestore}>
            <AutoComplete
                key={remountKey}
                label={props.label}
                note={props.description}
                required={props.required}
                placeholder={shownPlaceholder}
                disabled={disabled}
                size={props.size}
                startIcon={startIcon}
                displayResetAction={clearable && value !== null && !disabled}
                options={commandOptions}
                value={shownValue}
                shouldFilter={!anyAsValue}
                emptyMessage={emptyMessage}
                initialMessage={emptyMessage}
                optionRenderer={option => <PickerOptionRow option={option} />}
                validation={validation}
                onOpenChange={handleOpenChange}
                onValueSearch={handleSearch}
                onValueChange={handleChange}
            />
            {warning !== null && (
                <Alert type={"warning"} variant={"subtle"}>
                    {warning}
                </Alert>
            )}
        </div>
    );
};
