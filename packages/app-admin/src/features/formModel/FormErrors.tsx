import React, { useEffect } from "react";
import { useRef } from "react";
import { observer } from "mobx-react-lite";
import { Alert } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import type { IFormVM } from "./abstractions.js";

interface FormErrorsProps {
    form: IFormVM;
    className?: string;
}

export const FormErrors = observer(({ form, className }: FormErrorsProps) => {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (form.submitCount > 0 && form.errors.length > 0 && ref.current) {
            ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
        }
    }, [form.submitCount]);

    if (!form.hasErrors) {
        return null;
    }

    return (
        <div ref={ref} className={className}>
            <Alert type="danger" variant="subtle">
                <Heading level={6}>Some fields contain errors</Heading>
                <ul className="list-disc mt-sm">
                    {form.errors.map((error, index) => (
                        <li key={index} className={"my-xs"}>
                            {error.path ? (
                                <button
                                    type="button"
                                    className="underline cursor-pointer"
                                    onClick={() => form.focusField(error.path)}
                                >
                                    {error.breadcrumb
                                        ? error.breadcrumb.join(" › ")
                                        : (error.label ?? error.path)}
                                </button>
                            ) : (
                                error.label
                            )}
                            {error.path || error.label ? ": " : ""}
                            {error.message}
                        </li>
                    ))}
                </ul>
            </Alert>
        </div>
    );
});
