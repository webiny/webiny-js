import React, { useCallback } from "react";
import { useMemo } from "react";
import { makeDecoratable } from "~/utils.js";
import { withStaticProps } from "~/utils.js";
import { MultiFilePickerPrimitive } from "./primitives/index.js";
import { type MultiFilePickerPrimitiveProps } from "./primitives/index.js";
import { FormComponentErrorMessage } from "~/FormComponent/index.js";
import { FormComponentNote } from "~/FormComponent/index.js";
import { type FormComponentProps } from "~/FormComponent/index.js";
import { ImagePreview } from "~/FilePicker/primitives/components/index.js";
import { RichItemPreview } from "~/FilePicker/primitives/components/index.js";
import { TextOnlyPreview } from "~/FilePicker/primitives/components/index.js";

type MultiFilePickerProps = MultiFilePickerPrimitiveProps & FormComponentProps;

const BaseMultiFilePicker = ({
    label,
    description,
    note,
    disabled,
    validation,
    validate,
    onBlur: originalOnBlur,
    type = "area",
    ...props
}: MultiFilePickerProps) => {
    const { isValid: validationIsValid, message: validationMessage } = validation || {};
    const invalid = useMemo(() => validationIsValid === false, [validationIsValid]);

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
            <MultiFilePickerPrimitive
                {...props}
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

const DecoratableMultiFilePicker = makeDecoratable("MultiFilePicker", BaseMultiFilePicker);

const MultiFilePicker = withStaticProps(DecoratableMultiFilePicker, {
    Preview: {
        Image: ImagePreview,
        RichItem: RichItemPreview,
        TextOnly: TextOnlyPreview
    }
});
export { MultiFilePicker, type MultiFilePickerProps };
