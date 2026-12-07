import React from "react";
import { Input } from "@webiny/admin-ui";
import { limitNote } from "./limitNote.js";

export interface ListLimitFieldProps {
    /** The text as typed; `parseLimitText` turns it into the stored limit. */
    value: string;
    maxLimit: number;
    error: string | null;
    readOnly: boolean;
    onChange(text: string): void;
}

/** "Limit" with the note "Default 10, up to <maxLimit>", in both list forms. */
export const ListLimitField = (props: ListLimitFieldProps) => {
    const validation = props.error ? { isValid: false, message: props.error } : undefined;
    return (
        <Input
            label={"Limit"}
            type={"number"}
            value={props.value}
            note={limitNote(props.maxLimit)}
            validation={validation}
            disabled={props.readOnly}
            onChange={(value: string) => props.onChange(value)}
        />
    );
};
