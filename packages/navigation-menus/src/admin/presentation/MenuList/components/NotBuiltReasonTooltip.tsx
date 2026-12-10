import React from "react";
import { Tooltip } from "@webiny/admin-ui";

export interface NotBuiltReasonTooltipProps {
    reason: string | null;
    children: React.ReactNode;
}

/** The reason as a tooltip on "Not built" (as `CopyTag` does), when there is one. */
export const NotBuiltReasonTooltip = ({ reason, children }: NotBuiltReasonTooltipProps) => {
    if (!reason) {
        return <>{children}</>;
    }
    return <Tooltip content={reason} trigger={children} />;
};
