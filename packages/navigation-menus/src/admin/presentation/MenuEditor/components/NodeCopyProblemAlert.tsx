import React from "react";
import { observer } from "mobx-react-lite";
import { Alert, Grid } from "@webiny/admin-ui";
import type { NodeCopyVm } from "../NodeForm/NodeCopyVm.js";

export interface NodeCopyProblemAlertProps {
    copy: NodeCopyVm;
}

/** The problem of the node's target in a copy: not live, or not translated yet. */
export const NodeCopyProblemAlert = observer(({ copy }: NodeCopyProblemAlertProps) => {
    if (!copy.problem) {
        return null;
    }
    return (
        <Grid.Column span={12}>
            <Alert type={copy.problem.variant}>{copy.problem.text}</Alert>
        </Grid.Column>
    );
});
