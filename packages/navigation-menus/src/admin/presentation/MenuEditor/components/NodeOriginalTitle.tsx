import React from "react";
import { observer } from "mobx-react-lite";
import { Grid, Input } from "@webiny/admin-ui";
import type { NodeCopyVm } from "../NodeForm/NodeCopyVm.js";

export interface NodeOriginalTitleProps {
    copy: NodeCopyVm;
}

/** The original's title, read-only, under the Title of a node from the original in a copy. */
export const NodeOriginalTitle = observer(({ copy }: NodeOriginalTitleProps) => {
    const value = copy.originalTitle ?? copy.originalUsesTypeTitle;
    if (value === null) {
        return null;
    }
    return (
        <Grid.Column span={12}>
            <Input
                variant={"secondary"}
                label={copy.originalTitleLabel}
                value={value}
                disabled={true}
            />
        </Grid.Column>
    );
});
