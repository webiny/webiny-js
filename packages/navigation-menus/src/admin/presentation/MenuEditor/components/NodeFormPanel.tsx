import React from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Card } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { Grid } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import type { InputProps } from "@webiny/admin-ui";
import { RadioGroup } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Switch } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { SimpleForm } from "@webiny/app-admin/components/SimpleForm/index.js";
import { FormView } from "@webiny/app-admin/features/formModel/index.js";
import type { KeptFormState } from "~/admin/config/KeptFormState.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import type { MenuEditorPresenter } from "../abstractions.js";
import type { NodeFormVm } from "../NodeForm/abstractions.js";
import type { NodeTypeOption } from "../NodeForm/abstractions.js";
import { BASIC_GROUP } from "../nodeTypeGroups.js";
import { FieldErrorFocus } from "./FieldErrorFocus.js";
import { ListPreviewWidget } from "./ListPreviewWidget.js";
import { NodeActionsMenu } from "./NodeActionsMenu.js";
import { NodeFlagHeader } from "./NodeFlagHeader.js";
import { NodeCopyProblemAlert } from "./NodeCopyProblemAlert.js";
import { NodeOriginalTitle } from "./NodeOriginalTitle.js";
import { NodeOverridesSection } from "./NodeOverridesSection.js";

const MUTED = "text-neutral-strong";
// The fields a picker can take the focus on.
const PICKER_SELECTOR = "input,textarea,[role=combobox]";
// The DOM changes after which a pending focus is tried again: a field rendered or enabled.
const FOCUS_RETRY_OPTIONS: MutationObserverInit = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "aria-disabled"]
};
const EMPTY_TEXT = "Select a node to edit it.";
const NO_FORM_TEXT = "This node type has no settings.";
const UNKNOWN_TEXT =
    "This node type is not available. The node is hidden on the website with everything under it. You can move or delete it.";
const LOAD_PREVIEW_TEXT = "Load preview";
const ADD_CHILD_TEXT = "Add child";
const CUSTOM_FIELDS_FORM_NAME = "Navigation menu node fields";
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

export interface NodeFormPanelProps {
    presenter: MenuEditorPresenter.Interface;
}

interface NodeFormProps {
    presenter: MenuEditorPresenter.Interface;
    node: EditorNode;
    vm: NodeFormVm;
}

const providedBy = (options: NodeTypeOption[], type: string): string | undefined => {
    const group = options.find(option => option.value === type)?.group;
    return group && group !== BASIC_GROUP ? `Provided by ${group}` : undefined;
};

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

const HeaderActions = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => {
    const showFlagHeader = vm.copy !== null || vm.flaggedText !== "";
    const menu = <NodeActionsMenu presenter={presenter} nodeId={node.id} placement={"header"} />;
    const flagHeader = showFlagHeader ? (
        <NodeFlagHeader
            copy={vm.copy}
            flaggedText={vm.flaggedText}
            nodeId={node.id}
            copyEditor={presenter.copyEditor}
            showMarks={!presenter.vm.readOnly}
        />
    ) : null;
    const actions = (
        <>
            {flagHeader}
            {menu}
        </>
    );
    if (presenter.vm.readOnly || !vm.showAddChild) {
        return actions;
    }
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
            {actions}
        </>
    );
});

const TypeSelect = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => (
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

type DataFormSlot = "form" | "leadForm";

/** A focus request the form could not take yet, for the node it was made on. */
interface PendingFocus {
    nodeId: string;
    request: number;
}

interface DataFormProps extends NodeFormProps {
    slot: DataFormSlot;
}

/**
 * The registration's `data` form or lead form; the server's data issues as
 * `errors`. Keyed by node id, so two nodes of one type never share form state.
 */
const DataForm = createReactiveComponent(({ presenter, node, vm, slot }: DataFormProps) => {
    const nodeId = node.id;
    /*
     * Stable (`NodeDataFormProps`): a form may list them in its effects. `onChange` writes to the
     * selected node; `onTargetTitle` is bound to this node.
     */
    const onChange = useCallback(
        (data: Record<string, unknown>) => presenter.nodeForm.setData(data),
        [presenter]
    );
    const onTargetTitle = useCallback(
        (title: string | null) => presenter.nodeForm.setTargetTitle(nodeId, title),
        [presenter, nodeId]
    );
    const languageLabel = useCallback(
        (code: string | null) => presenter.languageLabel(code),
        [presenter]
    );
    const onKeep = useCallback(
        (state: KeptFormState | null) => presenter.keepForm(nodeId, state),
        [presenter, nodeId]
    );
    const Form = presenter.vm.nodeTypes.find(item => item.type === node.type)?.config?.[slot];
    if (!Form) {
        return null;
    }
    return (
        <Form
            key={node.id}
            node={node}
            data={node.data}
            onChange={onChange}
            errors={vm.issues.data}
            readOnly={vm.kind === "readOnly"}
            language={presenter.vm.language}
            onTargetTitle={onTargetTitle}
            languageLabel={languageLabel}
            onKeep={onKeep}
            kept={presenter.keptState(nodeId)}
            showUnfinished={presenter.showsUnfinished(nodeId)}
            saveAttempt={presenter.saveAttempt}
        />
    );
});

const LeadFormColumn = createReactiveComponent((props: NodeFormProps) => {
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

const TitleField = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => {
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

/** The Title with the original's title under it in a copy. */
const TitleFields = createReactiveComponent((props: NodeFormProps) => (
    <>
        <TitleField {...props} />
        {props.vm.copy ? <NodeOriginalTitle copy={props.vm.copy} /> : null}
    </>
));

const PlacementField = createReactiveComponent(({ presenter, vm }: NodeFormProps) => {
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

const CopyNote = createReactiveComponent(({ vm }: NodeFormProps) =>
    vm.copyNote ? (
        <Grid.Column span={12}>
            <Alert type={"info"}>{vm.copyNote}</Alert>
        </Grid.Column>
    ) : null
);

interface DataFormColumnProps extends NodeFormProps {
    /** The wrapper the "Pick a ..." action looks in. */
    wrapper: React.RefObject<HTMLDivElement | null>;
}

const DataFormColumn = createReactiveComponent(({ wrapper, ...props }: DataFormColumnProps) => {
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
});

/**
 * The fields of every node type after Title, as `Grid` columns: the switches side by side.
 */
const CommonFields = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => {
    const { nodeForm } = presenter;
    const readOnly = vm.kind === "readOnly";
    return (
        <>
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

const QueryInvalidAlert = createReactiveComponent(({ presenter, vm }: NodeFormProps) => {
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

const NodeFormFields = createReactiveComponent((props: NodeFormProps) => {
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

/**
 * The content of the editor's right panel: the selected node's
 * form.
 */
export const NodeFormPanel = createReactiveComponent(({ presenter }: NodeFormPanelProps) => {
    const { vm } = presenter.nodeForm;
    const { node } = vm;
    const nodeId = node?.id ?? null;
    const fields = useRef<HTMLDivElement>(null);
    const pending = useRef<PendingFocus | null>(null);
    const focusErrorRequest = presenter.focusErrorRequest;
    /*
     * The request at mount counts as handled: selecting a node or a remount never moves the focus.
     * A load that applied kept issues leaves its request open, so the first mount focuses them.
     */
    let initialRequest = focusErrorRequest;
    if (presenter.openedWithIssues) {
        initialRequest = focusErrorRequest - 1;
    }
    const handledRequest = useRef(initialRequest);
    const focusPending = useCallback(() => {
        const container = fields.current;
        if (!pending.current || !container) {
            return;
        }
        if (presenter.vm.readOnly) {
            pending.current = null;
            return;
        }
        const focus = new FieldErrorFocus(container);
        if (focus.focus(presenter.nodeForm.vm.issueKeys)) {
            pending.current = null;
        }
    }, [presenter]);
    /*
     * After a rejected save selected the first flagged node: its first wrapper with an issue, in
     * DOM order, takes the focus. A form still loading takes it once its control is there.
     */
    useEffect(() => {
        if (handledRequest.current === focusErrorRequest) {
            return;
        }
        handledRequest.current = focusErrorRequest;
        presenter.acknowledgeOpenedIssues();
        if (presenter.vm.readOnly || nodeId === null) {
            return;
        }
        pending.current = { nodeId, request: focusErrorRequest };
        focusPending();
    }, [presenter, focusErrorRequest, nodeId, focusPending]);
    // Another node, any click or focus change, or unmounting ends a pending focus.
    useEffect(() => {
        if (pending.current && pending.current.nodeId !== nodeId) {
            pending.current = null;
        }
        const container = fields.current;
        if (!container) {
            return;
        }
        const retry = new MutationObserver(() => focusPending());
        retry.observe(container, FOCUS_RETRY_OPTIONS);
        const drop = (): void => {
            pending.current = null;
        };
        document.addEventListener("focusin", drop, true);
        document.addEventListener("mousedown", drop, true);
        return () => {
            retry.disconnect();
            document.removeEventListener("focusin", drop, true);
            document.removeEventListener("mousedown", drop, true);
        };
    }, [nodeId, focusPending]);
    if (!node) {
        return <EmptyState size={"sm"} title={EMPTY_TEXT} />;
    }
    const title = node.title || vm.typeLabel;
    const formProps: NodeFormProps = { presenter, node, vm };

    const card = (
        <Card
            icon={<Card.Icon icon={vm.typeIcon ?? <CategoryIcon />} label={vm.typeLabel} />}
            title={
                <>
                    <Heading level={4}>{title}</Heading>
                    <Tag content={vm.headerTag} variant={"neutral-muted"} />
                    {vm.queryInvalid ? (
                        <Tag
                            content={vm.queryInvalid.tag}
                            variant={
                                vm.queryInvalid.confirmed ? "destructive-light" : "warning-light"
                            }
                        />
                    ) : null}
                </>
            }
            description={vm.breadcrumb || undefined}
            actions={<HeaderActions {...formProps} />}
            actionsPosition={"header"}
            elevation={"small"}
        >
            <div ref={fields}>
                <NodeFormFields {...formProps} />
            </div>
        </Card>
    );
    if (!presenter.listPreview.vm.visible) {
        return <SimpleForm size={"lg"}>{card}</SimpleForm>;
    }
    /*
     * A list node: the form and its preview side by side, wrapping when narrow; nothing sits
     * under them. One frame for both, wide enough for the
     * two columns, so a wrapped preview has the form's width.
     */
    return (
        <SimpleForm size={"xl"}>
            <div className={"flex flex-wrap gap-md items-start"}>
                <div className={"flex-[3_1_520px] min-w-0"}>{card}</div>
                <div className={"flex-[2_1_300px] min-w-0"}>
                    <ListPreviewWidget
                        preview={presenter.listPreview}
                        hideLoad={vm.queryInvalid?.confirmed === false}
                    />
                </div>
            </div>
        </SimpleForm>
    );
});
