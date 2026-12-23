import React from "react";
import { Input } from "@webiny/admin-ui";
import { ListLimit } from "./ListLimit.js";

export interface ListLimitFieldProps {
    value: string;
    maxLimit: number;
    error: string | null;
    readOnly: boolean;
    onChange(text: string): void;
}

export const ListLimitField = (props: ListLimitFieldProps) => {
    const validation = props.error ? { isValid: false, message: props.error } : undefined;
    return (
        <Input
            label={"Limit"}
            type={"number"}
            value={props.value}
            note={ListLimit.note(props.maxLimit)}
            validation={validation}
            disabled={props.readOnly}
            onChange={(value: string) => props.onChange(value)}
        />
    );
};
