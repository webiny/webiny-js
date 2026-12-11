import React from "react";
import { Select } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";
import { TRAILING_SLASH_OPTIONS } from "./TrailingSlashOptions.js";

export const TrailingSlashSettingInput = ({
    label,
    description,
    value,
    error,
    readOnly,
    inherited,
    note,
    onChange
}: SettingInputProps) => {
    return (
        <Select
            label={label}
            description={description ?? undefined}
            value={typeof value === "string" && value !== "" ? value : "leave"}
            onChange={next => onChange(next)}
            options={TRAILING_SLASH_OPTIONS}
            validation={error ? { isValid: false, message: error } : undefined}
            // The select has no read only mode: an inherited value is shown disabled.
            disabled={readOnly || inherited}
            variant={inherited ? "secondary" : "primary"}
            note={note}
        />
    );
};
