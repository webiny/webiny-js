import React, { useMemo } from "react";
import { makeDecoratable } from "~/utils.js";
import { generateId } from "~/utils.js";
import type { SelectPrimitiveProps } from "./primitives/index.js";
import { SelectPrimitive } from "./primitives/index.js";
import type { FormComponentProps } from "~/FormComponent/index.js";
import { FormComponentDescription } from "~/FormComponent/index.js";
import { FormComponentErrorMessage } from "~/FormComponent/index.js";
import { FormComponentLabel } from "~/FormComponent/index.js";
import { FormComponentNote } from "~/FormComponent/index.js";

type SelectProps = SelectPrimitiveProps & FormComponentProps;

const DecoratableSelect = ({
    label,
    description,
    note,
    hint,
    required,
    disabled,
    validation,
    ...props
}: SelectProps) => {
    const { isValid: validationIsValid, message: validationMessage } = validation || {};
    const invalid = useMemo(() => validationIsValid === false, [validationIsValid]);
    /* The label names the trigger, so `getByLabelText` / `{ label }` find the select. */
    const id = useMemo(() => generateId(props.id), [props.id]);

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
            <SelectPrimitive {...props} id={id} disabled={disabled} invalid={invalid} />
            <FormComponentErrorMessage
                text={validationMessage}
                invalid={invalid}
                disabled={disabled}
            />
            <FormComponentNote text={note} disabled={disabled} />
        </div>
    );
};
const Select = makeDecoratable("Select", DecoratableSelect);

export { Select, type SelectProps };
