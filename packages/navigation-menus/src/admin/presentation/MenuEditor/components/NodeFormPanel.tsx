import React from "react";
import { observer } from "mobx-react-lite";
import {
    Alert,
    Button,
    Card,
    EmptyState,
    Grid,
    Heading,
    Input,
    Select,
    Separator,
    Switch,
    Tag,
    Text,
    type SelectOptionDto
} from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { SimpleForm } from "@webiny/app-admin/components/SimpleForm/index.js";
import { FormView } from "@webiny/app-admin/features/formModel/index.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { DisabledWithReason } from "~/admin/presentation/MenuList/components/DisabledWithReason.js";
import type { IMenuEditorPresenter } from "../abstractions.js";
import type { NodeFormVm, NodeTypeOption } from "../NodeForm/abstractions.js";
import { BASIC_GROUP } from "../nodeTypeGroups.js";
import { NodeActionsMenu } from "./NodeActionsMenu.js";

const MUTED = "text-neutral-strong";
// Placeholders (Decisions 4, 8; brief task 18).
const EMPTY_TEXT = "Select a node to edit it.";
const NO_FORM_TEXT = "This node type has no form in the admin yet.";
const UNKNOWN_TEXT =
    "This node type is not available. The node is hidden on the website with everything under it. You can move or delete it.";
const ADD_CHILD_TEXT = "Add child";
const CUSTOM_FIELDS_FORM_NAME = "Navigation menu node fields";

export interface NodeFormPanelProps {
    presenter: IMenuEditorPresenter;
}

interface NodeFormProps {
    presenter: IMenuEditorPresenter;
    node: EditorNode;
    vm: NodeFormVm;
}

/** "Provided by <group>" (placeholder wording from the artboard); none for "Basic". */
const providedBy = (options: NodeTypeOption[], type: string): string | undefined => {
    const group = options.find(option => option.value === type)?.group;
    return group && group !== BASIC_GROUP ? `Provided by ${group}` : undefined;
};

/** The options under one entry per group, in the given order (Decision 20). */
const groupOptions = (options: NodeTypeOption[]): SelectOptionDto[] => {
    const groups: SelectOptionDto[] = [];
    for (const option of options) {
        const item: SelectOptionDto = { label: option.label, value: option.value };
        const group = groups.find(entry => entry.label === option.group);
        if (group) {
            group.options?.push(item);
        } else {
            groups.push({ label: option.group, options: [item] });
        }
    }
    return groups;
};

const customFieldsText = (count: number): string =>
    count === 1 ? "1 field added by your developers" : `${count} fields added by your developers`;

const HeaderActions = observer(({ presenter, node }: NodeFormProps) => {
    const addChildReason = presenter.addChildDisabledReason(node.id);
    const addChild = (
        <Button
            variant={"tertiary"}
            size={"sm"}
            icon={<AddIcon />}
            text={ADD_CHILD_TEXT}
            disabled={addChildReason !== null}
            onClick={() => presenter.openAddNode(node.id)}
        />
    );
    return (
        <>
            {addChildReason ? (
                <DisabledWithReason reason={addChildReason}>{addChild}</DisabledWithReason>
            ) : (
                addChild
            )}
            <NodeActionsMenu presenter={presenter} nodeId={node.id} placement={"header"} />
        </>
    );
});

const TypeSelect = observer(({ presenter, node, vm }: NodeFormProps) => (
    <Select
        label={"Node type"}
        displayResetAction={false}
        value={node.type}
        options={groupOptions(vm.typeOptions)}
        description={providedBy(vm.typeOptions, node.type)}
        startIcon={vm.typeIcon ?? <CategoryIcon />}
        validation={
            vm.typeChangeRefusal ? { isValid: false, message: vm.typeChangeRefusal } : undefined
        }
        disabled={vm.kind === "readOnly"}
        onChange={(type: string) => presenter.nodeForm.setType(type)}
    />
));

/** The registration's `data` form (Decision 4); the server's data issues as `errors`. */
const DataForm = observer(({ presenter, node, vm }: NodeFormProps) => {
    const Form = presenter.vm.nodeTypes.find(item => item.type === node.type)?.config?.form;
    if (!Form) {
        return null;
    }
    return (
        <Form
            node={node}
            data={node.data}
            onChange={data => presenter.nodeForm.setData(data)}
            errors={vm.issues.data}
            readOnly={vm.kind === "readOnly"}
        />
    );
});

/** The fields of every node type, as `Grid` columns: the switches side by side (`Main` artboard). */
const CommonFields = observer(({ presenter, node, vm }: NodeFormProps) => {
    const { nodeForm } = presenter;
    const readOnly = vm.kind === "readOnly";
    return (
        <>
            <Grid.Column span={12}>
                <Input
                    label={"Title"}
                    required={vm.titleRequired}
                    value={node.title ?? ""}
                    onChange={(title: string) => nodeForm.setTitle(title)}
                    validation={
                        vm.issues.title ? { isValid: false, message: vm.issues.title } : undefined
                    }
                    disabled={readOnly}
                />
            </Grid.Column>
            {vm.showOpenIn ? (
                <Grid.Column span={6}>
                    <Switch
                        label={"Open in new tab"}
                        description={"Off for links inside the site"}
                        checked={node.openIn === "blank"}
                        onChange={(on: boolean) => nodeForm.setOpenInNewTab(on)}
                        disabled={readOnly}
                    />
                </Grid.Column>
            ) : null}
            <Grid.Column span={6}>
                <Switch
                    label={"Visible"}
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
                        {customFieldsText(vm.customFieldsCount)}
                    </Text>
                    <FormView name={CUSTOM_FIELDS_FORM_NAME} form={vm.customFieldsForm.vm} />
                </Grid.Column>
            ) : null}
        </>
    );
});

const NodeFormFields = observer((props: NodeFormProps) => {
    const { vm } = props;
    const issues =
        vm.issues.other.length > 0 ? (
            <Grid.Column span={12}>
                <Alert type={"danger"}>
                    {vm.issues.other.map((issue, index) => (
                        <div key={`${index}-${issue}`}>{issue}</div>
                    ))}
                </Alert>
            </Grid.Column>
        ) : null;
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
                    <Alert type={"info"}>{NO_FORM_TEXT}</Alert>
                </Grid.Column>
            ) : null}
            <Grid.Column span={6}>
                <TypeSelect {...props} />
            </Grid.Column>
            {vm.kind === "noForm" ? null : (
                <Grid.Column span={12}>
                    <DataForm {...props} />
                </Grid.Column>
            )}
            <CommonFields {...props} />
        </Grid>
    );
});

/**
 * The content of the editor's right panel (Task 17 owns the panel itself): the selected node's
 * form (Decisions 4, 8, 9, 17, 19, 23).
 */
export const NodeFormPanel = observer(({ presenter }: NodeFormPanelProps) => {
    const { vm } = presenter.nodeForm;
    const { node } = vm;
    if (!node) {
        return <EmptyState size={"sm"} title={EMPTY_TEXT} />;
    }
    const title = node.title || vm.typeLabel;
    const formProps: NodeFormProps = { presenter, node, vm };

    // `Card` takes the header the artboard draws: icon, title and type tag on one line, the
    // breadcrumb under them, the actions on the right. The node id sits under the card.
    return (
        <SimpleForm size={"lg"}>
            <Card
                icon={<Card.Icon icon={vm.typeIcon ?? <CategoryIcon />} label={vm.typeLabel} />}
                title={
                    <>
                        <Heading level={4}>{title}</Heading>
                        <Tag content={vm.typeLabel} variant={"neutral-muted"} />
                    </>
                }
                description={vm.breadcrumb || undefined}
                actions={presenter.vm.readOnly ? undefined : <HeaderActions {...formProps} />}
                actionsPosition={"header"}
                elevation={"small"}
            >
                <NodeFormFields {...formProps} />
            </Card>
            <Text size={"sm"} className={MUTED}>{`Node ${node.id}`}</Text>
        </SimpleForm>
    );
});
