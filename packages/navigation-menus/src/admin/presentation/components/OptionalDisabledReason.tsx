import React from "react";
import { DisabledWithReason } from "./DisabledWithReason.js";

export interface OptionalDisabledReasonProps {
    reason: string | null;
    children: React.ReactElement;
}

export const OptionalDisabledReason = ({ reason, children }: OptionalDisabledReasonProps) => {
    if (!reason) {
        return children;
    }
    return <DisabledWithReason reason={reason}>{children}</DisabledWithReason>;
};
