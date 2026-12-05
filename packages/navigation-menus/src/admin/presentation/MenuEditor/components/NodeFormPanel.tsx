import React from "react";
import { observer } from "mobx-react-lite";
import {
    Alert,
    Button,
    EmptyState,
    Input,
    Select,
    Separator,
    Switch,
    Tag,
    Text,
    type SelectOptionDto
} from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import {
    SimpleForm,
    SimpleFormContent,
    SimpleFormFooter,
    SimpleFormHeader
} from "@webiny/app-admin/components/SimpleForm/index.js";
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
            <NodeActionsMenu presenter={presenter} nodeId={node.id} />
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

const CommonFields = observer(({ presenter, node, vm }: NodeFormProps) => {
    const { nodeForm } = presenter;
    const readOnly = vm.kind === "readOnly";
    return (
        <>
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
            {vm.showOpenIn ? (
                <Switch
                    label={"Open in new tab"}
                    description={"Off for links inside the site"}
                    checked={node.openIn === "blank"}
                    onChange={(on: boolean) => nodeForm.setOpenInNewTab(on)}
                    disabled={readOnly}
                />
            ) : null}
            <Switch
                label={"Visible"}
                description={"Shown on the website"}
                checked={!node.hidden}
                onChange={(visible: boolean) => nodeForm.setVisible(visible)}
                disabled={readOnly}
            />
            {vm.customFieldsForm ? (
                <>
                    <Separator variant={"accent"} labelPosition={"start"}>
                        {"Custom fields"}
                    </Separator>
                    <Text size={"sm"} className={MUTED}>
                        {customFieldsText(vm.customFieldsCount)}
                    </Text>
                    <FormView name={CUSTOM_FIELDS_FORM_NAME} form={vm.customFieldsForm.vm} />
                </>
            ) : null}
        </>
    );
});

const NodeFormFields = observer((props: NodeFormProps) => {
    const { vm } = props;
    if (vm.kind === "unknown") {
        return <Alert type={"warning"}>{UNKNOWN_TEXT}</Alert>;
    }
    return (
        <>
            {vm.kind === "noForm" ? <Alert type={"info"}>{NO_FORM_TEXT}</Alert> : null}
            <TypeSelect {...props} />
            {vm.kind === "noForm" ? null : <DataForm {...props} />}
            <CommonFields {...props} />
        </>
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

    return (
        <SimpleForm size={"lg"}>
            <SimpleFormHeader title={title} icon={vm.typeIcon ?? <CategoryIcon />}>
                <Tag content={vm.typeLabel} variant={"neutral-muted"} />
                {presenter.vm.readOnly ? null : <HeaderActions {...formProps} />}
            </SimpleFormHeader>
            <SimpleFormContent>
                {/* `SimpleFormHeader` takes no description: the breadcrumb leads the content. */}
                {vm.breadcrumb ? (
                    <Text size={"sm"} className={MUTED}>
                        {vm.breadcrumb}
                    </Text>
                ) : null}
                {vm.issues.other.length > 0 ? (
                    <Alert type={"danger"}>
                        {vm.issues.other.map((issue, index) => (
                            <div key={`${index}-${issue}`}>{issue}</div>
                        ))}
                    </Alert>
                ) : null}
                <NodeFormFields {...formProps} />
            </SimpleFormContent>
            <SimpleFormFooter>
                <Text size={"sm"}>{`Node ${node.id}`}</Text>
            </SimpleFormFooter>
        </SimpleForm>
    );
});
