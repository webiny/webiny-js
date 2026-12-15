import React from "react";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";

export interface ItemWithReasonProps {
    reason: string | null;
    children: React.ReactElement;
}

export const ItemWithReason = ({ reason, children }: ItemWithReasonProps) =>
    reason ? <DisabledWithReason reason={reason}>{children}</DisabledWithReason> : children;
