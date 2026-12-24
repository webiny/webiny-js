import React from "react";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import type { NodeCopyVm } from "~/admin/presentation/MenuEditor/NodeForm/NodeCopyVm.js";

export interface MarkButtonProps {
    copy: NodeCopyVm;
    children: React.ReactElement;
}

export const MarkButton = ({ copy, children }: MarkButtonProps) => {
    if (!copy.marksDisabled || !copy.readOnlyReason) {
        return children;
    }
    return <DisabledWithReason reason={copy.readOnlyReason}>{children}</DisabledWithReason>;
};
