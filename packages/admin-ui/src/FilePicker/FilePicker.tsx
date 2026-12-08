import React, { useCallback } from "react";
import { useMemo } from "react";
import { makeDecoratable } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { generateId } from "~/utils.js";
import { FilePickerDescription } from "./primitives/index.js";
import { FilePickerLabel } from "./primitives/index.js";
import { FilePickerPrimitive } from "./primitives/index.js";
import { type FilePickerPrimitiveProps } from "./primitives/index.js";
import { FormComponentErrorMessage } from "~/FormComponent/index.js";
import { FormComponentNote } from "~/FormComponent/index.js";
import { type FormComponentProps } from "~/FormComponent/index.js";
import { ImagePreview } from "~/FilePicker/primitives/components/index.js";
import { RichItemPreview } from "~/FilePicker/primitives/components/index.js";
import { TextOnlyPreview } from "~/FilePicker/primitives/components/index.js";

type FilePickerProps = FilePickerPrimitiveProps & Omit<FormComponentProps, "value">;

const BaseFilePicker = ({
    label,
    hint,
    description,
    note,
    required,
    disabled,
    validation,
    validate,
    onBlur: originalOnBlur,
    type = "area",
    ...props
}: FilePickerProps) => {
    const { isValid: validationIsValid, message: validationMessage } = validation || {};
    const invalid = useMemo(() => validationIsValid === false, [validationIsValid]);
    /* The label names the trigger button, wherever the label is drawn. */
    const id = useMemo(() => generateId(props.id), [props.id]);

    const onBlur = useCallback(
        async (e: React.FocusEvent<HTMLInputElement>) => {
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
            {type !== "area" && (
                <>
                    <FilePickerLabel
                        htmlFor={id}
                        label={label}
                        hint={hint}
                        required={required}
                        disabled={disabled}
                        invalid={invalid}
                    />
                    <FilePickerDescription description={description} disabled={disabled} />
                </>
            )}
            <FilePickerPrimitive
                {...props}
                id={id}
                label={label}
                description={description}
                disabled={disabled}
                invalid={invalid}
                onBlur={onBlur}
                type={type}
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

const DecoratableFilePicker = makeDecoratable("FilePicker", BaseFilePicker);

const FilePicker = withStaticProps(DecoratableFilePicker, {
    Preview: {
        Image: ImagePreview,
        RichItem: RichItemPreview,
        TextOnly: TextOnlyPreview
    }
});
export { FilePicker, type FilePickerProps };
