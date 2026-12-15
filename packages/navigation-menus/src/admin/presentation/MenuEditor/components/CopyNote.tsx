import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import type { NodeFormProps } from "./NodeFormProps.js";

export const CopyNote = createReactiveComponent(({ vm }: NodeFormProps) =>
    vm.copyNote ? (
        <Grid.Column span={12}>
            <Alert type={"info"}>{vm.copyNote}</Alert>
        </Grid.Column>
    ) : null
);
