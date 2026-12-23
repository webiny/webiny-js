import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Textarea } from "@webiny/admin-ui";

export interface RawWhereEditorProps {
    text: string;
    error: string | null;
    serverErrors: string[];
    readOnly: boolean;
    note?: string | null;
    onChange(text: string): void;
    onBlur(): void;
}

export const RawWhereEditor = (props: RawWhereEditorProps) => {
    const validation = props.error ? { isValid: false, message: props.error } : undefined;
    return (
        <div className={"flex flex-col gap-sm"}>
            <Textarea
                label={"Raw filter (JSON)"}
                description={props.note ?? undefined}
                rows={6}
                value={props.text}
                validation={validation}
                disabled={props.readOnly}
                onChange={(value: string) => props.onChange(value)}
                onBlur={() => props.onBlur()}
            />
            {props.serverErrors.length > 0 ? (
                <Alert type={"danger"} size={"sm"}>
                    {props.serverErrors.map((line, index) => (
                        <div key={`${index}-${line}`}>{line}</div>
                    ))}
                </Alert>
            ) : null}
        </div>
    );
};
