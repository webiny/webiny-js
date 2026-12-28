import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { NodeFormProps } from "./NodeFormProps.js";

const LOAD_PREVIEW_TEXT = "Load preview";

export const QueryInvalidAlert = createReactiveComponent(({ presenter, vm }: NodeFormProps) => {
    if (!vm.queryInvalid) {
        return null;
    }
    if (vm.queryInvalid.confirmed) {
        return (
            <Grid.Column span={12}>
                <Alert type={"danger"}>
                    <Text size={"md"} className={"font-semibold"} as={"div"}>
                        {vm.queryInvalid.alertTitle}
                    </Text>
                    <div>{vm.queryInvalid.alertText}</div>
                </Alert>
            </Grid.Column>
        );
    }
    // The user asking for the preview is the only thing that runs the query.
    return (
        <Grid.Column span={12}>
            <Alert
                type={"warning"}
                actions={
                    <Alert.Action
                        text={LOAD_PREVIEW_TEXT}
                        disabled={presenter.listPreview.vm.loading}
                        onClick={() => presenter.listPreview.load()}
                    />
                }
            >
                <Text size={"md"} className={"font-semibold"} as={"div"}>
                    {vm.queryInvalid.alertTitle}
                </Text>
                <div>{vm.queryInvalid.alertText}</div>
            </Alert>
        </Grid.Column>
    );
});
