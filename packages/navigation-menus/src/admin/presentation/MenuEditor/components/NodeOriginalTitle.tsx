import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Grid } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import type { NodeCopyVm } from "~/admin/presentation/MenuEditor/NodeForm/NodeCopyVm.js";

export interface NodeOriginalTitleProps {
    copy: NodeCopyVm;
}

/** The original's title, read-only, under the Title of a node from the original in a copy. */
export const NodeOriginalTitle = createReactiveComponent(({ copy }: NodeOriginalTitleProps) => {
    const value = copy.originalTitle ?? copy.originalUsesTypeTitle;
    if (value === null) {
        return null;
    }
    return (
        <Grid.Column span={12}>
            <Input variant={"secondary"} label={copy.originalTitleLabel} value={value} readOnly />
        </Grid.Column>
    );
});
