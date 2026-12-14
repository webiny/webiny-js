import React from "react";
import { useId } from "react";
import { Tooltip } from "@webiny/admin-ui";

export interface DisabledWithReasonProps {
    reason: string;
    children: React.ReactElement;
}

/** A disabled action with its reason on hover and for assistive technology. */
export const DisabledWithReason = ({ reason, children }: DisabledWithReasonProps) => {
    const descriptionId = useId();

    return (
        <span aria-describedby={descriptionId}>
            <Tooltip content={reason} trigger={children} />
            <span id={descriptionId} className={"sr-only"}>
                {reason}
            </span>
        </span>
    );
};
