import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Grid } from "@webiny/admin-ui";
import { DataForm } from "./DataForm.js";
import type { NodeFormProps } from "./NodeFormProps.js";

interface DataFormColumnProps extends NodeFormProps {
    /** The wrapper the "Pick a ..." action looks in. */
    wrapper: React.RefObject<HTMLDivElement | null>;
}

export const DataFormColumn = createReactiveComponent(
    ({ wrapper, ...props }: DataFormColumnProps) => {
        if (props.vm.kind === "noForm") {
            return null;
        }
        return (
            <Grid.Column span={12}>
                <div ref={wrapper}>
                    <DataForm {...props} slot={"form"} />
                </div>
            </Grid.Column>
        );
    }
);
