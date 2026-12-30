import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Grid } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import type { InputProps } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import type { NodeFormProps } from "./NodeFormProps.js";

export const TitleField = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => {
    let validation: InputProps["validation"];
    if (vm.issues.title) {
        validation = { isValid: false, message: vm.issues.title };
    }
    return (
        <Grid.Column span={12}>
            <div data-node-field={"title"}>
                <Input
                    label={
                        vm.titleTag ? (
                            <span className={"flex items-center gap-sm"}>
                                {"Title"}
                                <Tag content={vm.titleTag} variant={"neutral-muted"} />
                            </span>
                        ) : (
                            "Title"
                        )
                    }
                    required={vm.titleRequired}
                    value={node.title ?? ""}
                    placeholder={vm.titlePlaceholder || undefined}
                    description={vm.titleDescription}
                    onChange={(title: string) => presenter.nodeForm.setTitle(title)}
                    validation={validation}
                    disabled={vm.kind === "readOnly"}
                />
            </div>
        </Grid.Column>
    );
});
