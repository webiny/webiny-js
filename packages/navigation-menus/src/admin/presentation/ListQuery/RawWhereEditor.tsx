import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Textarea } from "@webiny/admin-ui";

export interface RawWhereEditorProps {
    text: string;
    /** The parse error of the text, shown under the field. */
    error: string | null;
    /** "<path>: <message>" lines (`ListQueryErrorText.rawWhere`). */
    serverErrors: string[];
    readOnly: boolean;
    /** Shown under the label: why the filter opened in Raw (`ListQueryState.rawNote`). */
    note?: string | null;
    onChange(text: string): void;
    onBlur(): void;
}

/** The whole `where` as JSON: checked while typing (the owner debounces), applied on blur. */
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
