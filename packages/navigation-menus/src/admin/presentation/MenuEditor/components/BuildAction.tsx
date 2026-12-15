import React from "react";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";

export interface BuildActionProps {
    enabled: boolean;
    reason: string | null;
    children: React.ReactElement;
}

export const BuildAction = ({ enabled, reason, children }: BuildActionProps) => {
    if (enabled || !reason) {
        return children;
    }
    return <DisabledWithReason reason={reason}>{children}</DisabledWithReason>;
};
