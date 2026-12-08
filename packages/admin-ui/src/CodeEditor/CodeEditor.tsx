import React, { useMemo } from "react";
import { makeDecoratable } from "~/utils.js";
import type { CodeEditorPrimitiveProps } from "./CodeEditorPrimitive.js";
import { CodeEditorPrimitive } from "./CodeEditorPrimitive.js";
import type { FormComponentProps } from "~/FormComponent/index.js";
import { FormComponentDescription } from "~/FormComponent/index.js";
import { FormComponentErrorMessage } from "~/FormComponent/index.js";
import { FormComponentLabel } from "~/FormComponent/index.js";
import { FormComponentNote } from "~/FormComponent/index.js";

type CodeEditorProps = CodeEditorPrimitiveProps & FormComponentProps;

const DecoratableCodeEditor = ({
    label,
    description,
    note,
    hint,
    required,
    disabled = false,
    validation,
    ...props
}: CodeEditorProps) => {
    const { isValid: validationIsValid, message: validationMessage } = validation || {};
    const invalid = useMemo(() => validationIsValid === false, [validationIsValid]);

    return (
        <div className={"w-full"}>
            <FormComponentLabel
                text={label}
                hint={hint}
                required={required}
                disabled={disabled}
                invalid={invalid}
            />
            <FormComponentDescription text={description} disabled={disabled} />
            <CodeEditorPrimitive
                {...props}
                /* Monaco names its own textarea (`ariaLabel`); it can't point at the label element. */
                options={{
                    ...(typeof label === "string" ? { ariaLabel: label } : {}),
                    ...props.options
                }}
                disabled={disabled}
            />
            <FormComponentErrorMessage
                text={validationMessage}
                invalid={invalid}
                disabled={disabled}
            />
            <FormComponentNote text={note} disabled={disabled} />
        </div>
    );
};
const CodeEditor = makeDecoratable("CodeEditor", DecoratableCodeEditor);

export { CodeEditor, type CodeEditorProps };
