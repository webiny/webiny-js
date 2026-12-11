import React from "react";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";

export interface OptionalDisabledReasonProps {
    reason: string | null;
    children: React.ReactElement;
}

/** The child as it is, or with its reason on hover when there is one. */
export const OptionalDisabledReason = ({ reason, children }: OptionalDisabledReasonProps) => {
    if (!reason) {
        return children;
    }
    return <DisabledWithReason reason={reason}>{children}</DisabledWithReason>;
};
