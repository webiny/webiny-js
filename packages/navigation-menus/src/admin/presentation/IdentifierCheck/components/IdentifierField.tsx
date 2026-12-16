import React from "react";
import { Input } from "@webiny/admin-ui";
import type { IdentifierFeedbackVm } from "~/admin/presentation/IdentifierCheck/IdentifierFeedback.js";

export interface IdentifierFieldProps {
    label: string;
    /** Shown under the label (the `Input` `description` prop). */
    description?: string;
    value: string;
    /** The live availability note or message, from the dialog's vm. */
    feedback: IdentifierFeedbackVm;
    disabled: boolean;
    onChange(value: string): void;
    onEnter?(): void;
}

/** An identifier input with the live availability note or message. */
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
