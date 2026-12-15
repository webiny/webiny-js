import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Grid } from "@webiny/admin-ui";
import { DataForm } from "./DataForm.js";
import type { NodeFormProps } from "./NodeFormProps.js";

export const LeadFormColumn = createReactiveComponent((props: NodeFormProps) => {
    const { presenter, node } = props;
    const config = presenter.vm.nodeTypes.find(item => item.type === node.type)?.config;
    if (!config?.leadForm) {
        return null;
    }
    return (
        <Grid.Column span={12}>
            <DataForm {...props} slot={"leadForm"} />
        </Grid.Column>
    );
});
