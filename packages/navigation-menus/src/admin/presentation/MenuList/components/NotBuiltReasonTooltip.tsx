import React from "react";
import { Tooltip } from "@webiny/admin-ui";

export interface NotBuiltReasonTooltipProps {
    reason: string | null;
    children: React.ReactNode;
}

export const NotBuiltReasonTooltip = ({ reason, children }: NotBuiltReasonTooltipProps) => {
    if (!reason) {
        return <>{children}</>;
    }
    return <Tooltip content={reason} trigger={children} />;
};
