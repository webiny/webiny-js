import React from "react";
import { Input } from "@webiny/admin-ui";
import type { IdentifierFeedbackVm } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";

export interface IdentifierFieldProps {
    label: string;
    description?: string;
    value: string;
    feedback: IdentifierFeedbackVm;
    disabled: boolean;
    onChange(value: string): void;
    onEnter?(): void;
}

export const IdentifierField = ({
    label,
    description,
    value,
    feedback,
    disabled,
    onChange,
    onEnter
}: IdentifierFieldProps) => (
    <Input
        label={label}
        description={description}
        required={true}
        value={value}
        disabled={disabled}
        onChange={onChange}
        onEnter={onEnter}
        note={feedback.note}
        validation={feedback.validation}
    />
);
