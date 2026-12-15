import React from "react";
import { DisabledWithReason } from "../../components/DisabledWithReason.js";
import type { NodeCopyVm } from "../NodeForm/NodeCopyVm.js";

export interface MarkButtonProps {
    copy: NodeCopyVm;
    children: React.ReactElement;
}

/** A disabled mark explains why when it can; while saving there is no reason. */
export const MarkButton = ({ copy, children }: MarkButtonProps) => {
    if (!copy.marksDisabled || !copy.readOnlyReason) {
        return children;
    }
    return <DisabledWithReason reason={copy.readOnlyReason}>{children}</DisabledWithReason>;
};
