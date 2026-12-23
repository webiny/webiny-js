import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import type { NodeCopyVm } from "~/admin/presentation/MenuEditor/NodeForm/NodeCopyVm.js";

export interface NodeCopyProblemAlertProps {
    copy: NodeCopyVm;
    onPick: () => void;
}

export const NodeCopyProblemAlert = createReactiveComponent(
    ({ copy, onPick }: NodeCopyProblemAlertProps) => {
        if (!copy.problem) {
            return null;
        }
        let action: React.ReactElement | undefined;
        if (copy.problem.actionText) {
            action = <Alert.Action text={copy.problem.actionText} onClick={onPick} />;
        }
        return (
            <Grid.Column span={12}>
                <Alert type={copy.problem.variant} actions={action}>
                    {copy.problem.text}
                </Alert>
            </Grid.Column>
        );
    }
);
