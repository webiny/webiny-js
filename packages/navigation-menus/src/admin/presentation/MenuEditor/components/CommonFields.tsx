import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Grid } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Switch } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { FormView } from "@webiny/app-admin/features/formModel/index.js";
import { NODE_SETTING_LABELS } from "~/admin/domain/nodeSettingLabels.js";
import { CustomFieldsText } from "~/admin/presentation/MenuEditor/NodeForm/CustomFieldsText.js";
import type { NodeFormProps } from "./NodeFormProps.js";

const MUTED = "text-neutral-strong";
const CUSTOM_FIELDS_FORM_NAME = "Navigation menu node fields";

/**
 * The fields of every node type after Title, as `Grid` columns: the switches side by side.
 */
export const CommonFields = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => {
    const { nodeForm } = presenter;
    const readOnly = vm.kind === "readOnly";
    return (
        <>
            {vm.showOpenIn ? (
                <Grid.Column span={6}>
                    <Switch
                        label={NODE_SETTING_LABELS.openIn}
                        description={"Off for links inside the site"}
                        checked={node.openIn === "blank"}
                        onChange={(on: boolean) => nodeForm.setOpenInNewTab(on)}
                        disabled={readOnly}
                    />
                </Grid.Column>
            ) : null}
            <Grid.Column span={6}>
                <Switch
                    label={NODE_SETTING_LABELS.hidden}
                    description={"Shown on the website"}
                    variant={"branded"}
                    checked={!node.hidden}
                    onChange={(visible: boolean) => nodeForm.setVisible(visible)}
                    disabled={readOnly}
                />
            </Grid.Column>
            {vm.customFieldsForm ? (
                <Grid.Column span={12}>
                    <Separator variant={"accent"} labelPosition={"start"}>
                        {"Custom fields"}
                    </Separator>
                    <Text size={"sm"} className={MUTED}>
                        {CustomFieldsText.of(vm.customFieldsCount)}
                    </Text>
                    <FormView name={CUSTOM_FIELDS_FORM_NAME} form={vm.customFieldsForm.vm} />
                </Grid.Column>
            ) : null}
        </>
    );
});
