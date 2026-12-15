import React from "react";
import { useState } from "react";
import { MultiAutoComplete } from "@webiny/admin-ui";
import type { PickerOption } from "./PickerOption.js";
import { PickerChip } from "./PickerChip.js";
import { PickerOptions } from "./PickerOptions.js";
import { PickerOptionRow } from "./PickerOptionRow.js";
import { usePickerRemountKey } from "./usePickerRemountKey.js";
import { usePickerFocusRestore } from "./usePickerFocusRestore.js";
import { usePickerSearchReset } from "./usePickerSearchReset.js";

export interface WorkflowMultiPickerProps {
    values: string[];
    selected: PickerOption[];
    options: PickerOption[];
    onSearch(search: string): void;
    onChange(ids: string[]): void;
    placeholder: string;
    disabled: boolean;
    error: string | null;
    label: string;
    // The hint under the field (admin-ui `note`, C8).
    description?: string;
    required?: boolean;
}

/*
 * The shared searchable multi picker (R282, UI-3) over admin-ui `MultiAutoComplete`. `options` are
 * the search results (shown up to 50); `selected` are the chosen items with their labels, so a chip
 * keeps its label when a search narrows the list. A chosen id nobody knows is a chip "Unknown item"
 * with a warning; an option with a warning shows it on its chip and in the list.
 */
export const WorkflowMultiPicker = (props: WorkflowMultiPickerProps) => {
    const { values, selected, options, onSearch, onChange, placeholder, disabled, error } = props;
    const [query, setQuery] = useState("");

    const limited = PickerOptions.limit(options);
    const chosen = PickerOptions.resolveSelection(values, selected, options);
    const remountKey = usePickerRemountKey(chosen);
    const focusRestore = usePickerFocusRestore(remountKey);
    usePickerSearchReset(remountKey, query, () => {
        setQuery("");
        onSearch("");
    });
    const commandOptions = PickerOptions.commandOptions(
        chosen,
        limited.options,
        limited.hasMore,
        query
    );
    const emptyMessage = PickerOptions.emptyMessage(query);
    const validation = error === null ? undefined : { isValid: false, message: error };

    const handleOpenChange = (open: boolean) => {
        // The parent searched for the typed text; it starts over when the picker closes.
        if (!open && query !== "") {
            setQuery("");
            onSearch("");
        }
    };

    const handleSearch = (search: string) => {
        setQuery(search);
        onSearch(search);
    };

    const handleChange = (ids: string[]) => {
        if (query !== "") {
            setQuery("");
            onSearch("");
        }
        const uniqueIds = new Set(ids);
        onChange([...uniqueIds]);
    };

    const handleRemove = (id: string) => {
        const remaining = values.filter(value => value !== id);
        handleChange(remaining);
    };

    const renderChip = (option: PickerOption) => {
        return (
            <PickerChip
                key={option.id}
                option={option}
                disabled={disabled}
                onRemove={handleRemove}
            />
        );
    };

    return (
        <div className={"w-full"} {...focusRestore}>
            <MultiAutoComplete
                key={remountKey}
                uniqueValues
                label={props.label}
                note={props.description}
                required={props.required}
                placeholder={placeholder}
                disabled={disabled}
                options={commandOptions}
                values={values}
                emptyMessage={emptyMessage}
                initialMessage={emptyMessage}
                optionRenderer={option => <PickerOptionRow option={option} />}
                selectedOptionRenderer={renderChip}
                validation={validation}
                onOpenChange={handleOpenChange}
                onValueSearch={handleSearch}
                onValuesChange={handleChange}
            />
        </div>
    );
};
