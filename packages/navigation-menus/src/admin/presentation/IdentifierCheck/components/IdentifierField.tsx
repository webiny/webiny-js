import React from "react";
import { Input } from "@webiny/admin-ui";
import type { IdentifierState } from "../IdentifierState.js";

const INVALID_IDENTIFIER = "Use lowercase letters, numbers and hyphens.";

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

interface IdentifierFeedback {
    note?: string;
    message?: string;
}

const identifierFeedback = (
    state: IdentifierState,
    checkFailedNote: string | undefined
): IdentifierFeedback => {
    switch (state.kind) {
        case "checking":
            return { note: "Checking…" };
        case "available":
            return { note: "Available" };
        case "taken":
            return { message: `${state.takenByTitle} already uses this identifier.` };
        case "invalid":
            return { message: INVALID_IDENTIFIER };
        case "error":
            return { note: checkFailedNote };
        default:
            return {};
    }
};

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
    const feedback = identifierFeedback(state, checkFailedNote);
    const validation = feedback.message ? { isValid: false, message: feedback.message } : undefined;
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
            validation={validation}
        />
    );
};
