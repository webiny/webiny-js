import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Grid } from "@webiny/admin-ui";
import { RadioGroup } from "@webiny/admin-ui";
import type { NodeFormProps } from "./NodeFormProps.js";

const PLACEMENT_ITEMS = [
    {
        value: "children",
        label: "As children",
        description: "Under this node, which is a link or label itself."
    },
    {
        value: "inline",
        label: "In line",
        description: "In place of this node, next to its siblings."
    }
];

export const PlacementField = createReactiveComponent(({ presenter, vm }: NodeFormProps) => {
    if (!vm.placement) {
        return null;
    }
    return (
        <Grid.Column span={12}>
            <RadioGroup
                label={vm.placement.label}
                orientation={"horizontal"}
                items={PLACEMENT_ITEMS}
                value={vm.placement.value}
                onChange={(value: string) =>
                    presenter.nodeForm.setExpandPlacement(
                        value === "inline" ? "inline" : "children"
                    )
                }
                disabled={vm.kind === "readOnly"}
            />
        </Grid.Column>
    );
});
