import React from "react";
import { Alert } from "@webiny/admin-ui";
import { FormComponentLabel } from "@webiny/admin-ui";
import { STEP_FORM_MESSAGES } from "../../stepFormMessages.js";

interface PickerFailureProps {
    label: string;
    retry(): void;
}

export const PickerFailure = ({ label, retry }: PickerFailureProps) => {
    return (
        <div className={"w-full"}>
            <FormComponentLabel text={label} />
            <Alert
                type={"danger"}
                variant={"subtle"}
                actions={<Alert.Action text={STEP_FORM_MESSAGES.tryAgain} onClick={retry} />}
            >
                {STEP_FORM_MESSAGES.optionsFailed}
            </Alert>
        </div>
    );
};
