import React from "react";
import { Input } from "@webiny/admin-ui";
import type { SettingInputProps } from "~/admin/config/SettingInputProps.js";

export const TextSettingInput = ({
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
        <Input
            label={label}
            description={description ?? undefined}
            value={typeof value === "string" ? value : ""}
            onChange={next => onChange(next)}
            validation={error ? { isValid: false, message: error } : undefined}
            disabled={readOnly && !inherited}
            readOnly={inherited}
            variant={inherited ? "secondary" : "primary"}
            note={note}
        />
    );
};
