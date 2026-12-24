import React from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { CommonFields } from "./CommonFields.js";
import { CopyNote } from "./CopyNote.js";
import { DataFormColumn } from "./DataFormColumn.js";
import { LeadFormColumn } from "./LeadFormColumn.js";
import { NodeCopyProblemAlert } from "./NodeCopyProblemAlert.js";
import type { NodeFormProps } from "./NodeFormProps.js";
import { NodeOverridesSection } from "./NodeOverridesSection.js";
import { PlacementField } from "./PlacementField.js";
import { QueryInvalidAlert } from "./QueryInvalidAlert.js";
import { TitleFields } from "./TitleFields.js";
import { TypeSelect } from "./TypeSelect.js";

const MUTED = "text-neutral-strong";
// The fields a picker can take the focus on.
const PICKER_SELECTOR = "input,textarea,[role=combobox]";
const NO_FORM_TEXT = "This node type has no settings.";
const UNKNOWN_TEXT =
    "This node type is not available. The node is hidden on the website with everything under it. You can move or delete it.";

export const NodeFormFields = createReactiveComponent((props: NodeFormProps) => {
    const { vm } = props;
    const dataFormWrapper = useRef<HTMLDivElement>(null);
    // A form lists its picker last: the CMS entry form has the model select before it.
    const onPick = (): void => {
        const fields = dataFormWrapper.current?.querySelectorAll<HTMLElement>(PICKER_SELECTOR);
        fields?.[fields.length - 1]?.focus();
    };
    const issues = (
        <>
            <QueryInvalidAlert {...props} />
            {vm.copy ? <NodeCopyProblemAlert copy={vm.copy} onPick={onPick} /> : null}
            {vm.issues.other.length > 0 ? (
                <Grid.Column span={12}>
                    <Alert type={"danger"}>
                        {vm.issues.other.map((issue, index) => (
                            <div key={`${index}-${issue}`}>{issue}</div>
                        ))}
                    </Alert>
                </Grid.Column>
            ) : null}
        </>
    );
    if (vm.kind === "unknown") {
        return (
            <Grid>
                {issues}
                <Grid.Column span={12}>
                    <Alert type={"warning"}>{UNKNOWN_TEXT}</Alert>
                </Grid.Column>
            </Grid>
        );
    }
    return (
        <Grid>
            {issues}
            {vm.kind === "noForm" ? (
                <Grid.Column span={12}>
                    <Text size={"sm"} className={MUTED}>
                        {NO_FORM_TEXT}
                    </Text>
                </Grid.Column>
            ) : null}
            <Grid.Column span={6}>
                <TypeSelect {...props} />
            </Grid.Column>
            <LeadFormColumn {...props} />
            {vm.placement ? (
                // Expanding types: Title, the copy note, placement, then the data form.
                <>
                    <TitleFields {...props} />
                    <CopyNote {...props} />
                    <PlacementField {...props} />
                    <DataFormColumn {...props} wrapper={dataFormWrapper} />
                </>
            ) : (
                <>
                    <CopyNote {...props} />
                    <DataFormColumn {...props} wrapper={dataFormWrapper} />
                    <TitleFields {...props} />
                </>
            )}
            {vm.overrides ? (
                <NodeOverridesSection
                    nodeForm={props.presenter.nodeForm}
                    menuSettings={props.presenter.menuSettings}
                />
            ) : null}
            <CommonFields {...props} />
        </Grid>
    );
});
