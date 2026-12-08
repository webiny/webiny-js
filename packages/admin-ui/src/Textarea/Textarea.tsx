import React, { useCallback } from "react";
import { useMemo } from "react";
import { generateId } from "~/utils.js";
import { makeDecoratable } from "~/utils.js";
import type { TextareaPrimitiveProps } from "./TextareaPrimitive.js";
import { TextareaPrimitive } from "./TextareaPrimitive.js";
import type { FormComponentProps } from "~/FormComponent/index.js";
import { FormComponentDescription } from "~/FormComponent/index.js";
import { FormComponentErrorMessage } from "~/FormComponent/index.js";
import { FormComponentLabel } from "~/FormComponent/index.js";
import { FormComponentNote } from "~/FormComponent/index.js";

type TextareaGroupProps = Omit<TextareaPrimitiveProps, "onChange"> & FormComponentProps;

const DecoratableTextarea = ({
    label,
    description,
    note,
    hint,
    required,
    disabled,
    validation,
    validate,
    onBlur: originalOnBlur,
    ...props
}: TextareaGroupProps) => {
    const { isValid: validationIsValid, message: validationMessage } = validation || {};
    const id = useMemo(() => generateId(props.id), [props.id]);
    const invalid = useMemo(() => validationIsValid === false, [validationIsValid]);

    const onBlur = useCallback(
        async (e: React.FocusEvent<HTMLTextAreaElement>) => {
            if (validate) {
                // Since we are accessing event in an async operation, we need to persist it.
                // See https://reactjs.org/docs/events.html#event-pooling.
                e.persist();
                await validate();
            }
            originalOnBlur && originalOnBlur(e);
        },
        [validate, originalOnBlur]
    );

    return (
        <div className={"w-full"}>
            <FormComponentLabel
                htmlFor={id}
                text={label}
                hint={hint}
                required={required}
                disabled={disabled}
                invalid={invalid}
            />
            <FormComponentDescription text={description} disabled={disabled} />
            <TextareaPrimitive
                {...props}
                id={id}
                disabled={disabled}
                invalid={invalid}
                onBlur={onBlur}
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
const Textarea = makeDecoratable("Textarea", DecoratableTextarea);

export { Textarea };
