import React from "react";
import { Input } from "@webiny/admin-ui";
import { IdentifierFeedback } from "../IdentifierFeedback.js";
import type { IdentifierState } from "../IdentifierState.js";

export interface IdentifierFieldProps {
    label: string;
    /** Shown under the label (the `Input` `description` prop). */
    description?: string;
    value: string;
    state: IdentifierState;
    disabled: boolean;
    onChange(value: string): void;
    onEnter?(): void;
    /** New menu only: the field note shown when the availability check itself failed. */
    checkFailedNote?: string;
}

/** An identifier input with the live availability note or message. */
export const IdentifierField = ({
    label,
    description,
    value,
    state,
    disabled,
    onChange,
    onEnter,
    checkFailedNote
}: IdentifierFieldProps) => {
    const feedback = IdentifierFeedback.from(state, checkFailedNote);
    return (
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
};
