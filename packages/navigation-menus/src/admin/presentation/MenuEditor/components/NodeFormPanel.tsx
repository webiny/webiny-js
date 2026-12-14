import React, { useCallback, useEffect, useRef } from "react";
import { observer } from "mobx-react-lite";
import {
    Alert,
    Button,
    Card,
    EmptyState,
    Grid,
    Heading,
    Input,
    type InputProps,
    RadioGroup,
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
import { DisabledWithReason } from "~/admin/presentation/components/DisabledWithReason.js";
import type { IMenuEditorPresenter } from "../abstractions.js";
import type { NodeFormVm, NodeTypeOption } from "../NodeForm/abstractions.js";
import { BASIC_GROUP } from "../nodeTypeGroups.js";
import { ListPreviewWidget } from "./ListPreviewWidget.js";
import { NodeActionsMenu } from "./NodeActionsMenu.js";
import { NodeFlagHeader } from "./NodeFlagHeader.js";
import { NodeCopyProblemAlert } from "./NodeCopyProblemAlert.js";
import { NodeOriginalTitle } from "./NodeOriginalTitle.js";
import { NodeOverridesSection } from "./NodeOverridesSection.js";

const MUTED = "text-neutral-strong";
// The fields a picker can take the focus on (7g Decision 5).
const PICKER_SELECTOR = "input,textarea,[role=combobox]";
// The enabled controls a rejected save can focus.
const ENABLED_FOCUS_SELECTOR =
    "input:not(:disabled),textarea:not(:disabled),[role=combobox]:not([disabled]):not([aria-disabled=true])";
// The field wrappers a rejected save looks in, in DOM order (answer 137); the value is the key.
const FIELD_SELECTOR = "[data-node-field]";
// Placeholders (Decisions 4, 8; brief task 18).
const EMPTY_TEXT = "Select a node to edit it.";
const NO_FORM_TEXT = "This node type has no settings.";
const UNKNOWN_TEXT =
    "This node type is not available. The node is hidden on the website with everything under it. You can move or delete it.";
// Placeholder (user decision 2026-12-09); the same label as the preview widget's button.
const LOAD_PREVIEW_TEXT = "Load preview";
const ADD_CHILD_TEXT = "Add child";
const CUSTOM_FIELDS_FORM_NAME = "Navigation menu node fields";
// Placeholders (Decision 4; one core wording for every list type, designer question).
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

const HeaderActions = observer(({ presenter, node, vm }: NodeFormProps) => {
    // The walk shows in any menu, the marks only in a copy (A93).
    const showFlagHeader = vm.copy !== null || vm.flaggedText !== "";
    // A read-only editor keeps only the flagged walk.
    if (presenter.vm.readOnly) {
        if (!showFlagHeader) {
            return null;
        }
        return (
            <NodeFlagHeader
                copy={vm.copy}
                flaggedText={vm.flaggedText}
                nodeId={node.id}
                copyEditor={presenter.copyEditor}
                showMarks={false}
            />
        );
    }
    const menu = <NodeActionsMenu presenter={presenter} nodeId={node.id} placement={"header"} />;
    let actions = menu;
    if (showFlagHeader) {
        actions = (
            <>
                <NodeFlagHeader
                    copy={vm.copy}
                    flaggedText={vm.flaggedText}
                    nodeId={node.id}
                    copyEditor={presenter.copyEditor}
                />
                {menu}
            </>
        );
    }
    if (!vm.showAddChild) {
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

/** Which registration form `DataForm` renders: the data form or the lead form (A6). */
type DataFormSlot = "form" | "leadForm";

interface DataFormProps extends NodeFormProps {
    slot: DataFormSlot;
}

/**
 * The registration's `data` form (Decision 4) or lead form (A6); the server's data issues as
 * `errors`. Keyed by node id, so two nodes of one type never share form state.
 */
const DataForm = observer(({ presenter, node, vm, slot }: DataFormProps) => {
    const nodeId = node.id;
    // Stable (`NodeDataFormProps`): a form may list them in its effects. `onChange` writes to the
    // selected node; `onTargetTitle` is bound to this node.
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
        />
    );
});

/** The registration's lead form, right after Node type (A6); nothing for a type without one. */
const LeadFormColumn = observer((props: NodeFormProps) => {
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

/** The Title, with the inherited title's tag, placeholder and description (Decision 5). */
const TitleField = observer(({ presenter, node, vm }: NodeFormProps) => {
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
const TitleFields = observer((props: NodeFormProps) => (
    <>
        <TitleField {...props} />
        {props.vm.copy ? <NodeOriginalTitle copy={props.vm.copy} /> : null}
    </>
));

/** "As children" / "In line" for a type that expands (Decision 4). */
const PlacementField = observer(({ presenter, vm }: NodeFormProps) => {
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

/** The note on a node from the original in a copy (Decision 19). */
const CopyNote = observer(({ vm }: NodeFormProps) =>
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

const DataFormColumn = observer(({ wrapper, ...props }: DataFormColumnProps) => {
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
 * The fields of every node type after Title, as `Grid` columns: the switches side by side (`Main`
 * artboard).
 */
const CommonFields = observer(({ presenter, node, vm }: NodeFormProps) => {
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

/** The invalid query Alert at the form top (Decision 10). */
const QueryInvalidAlert = observer(({ presenter, vm }: NodeFormProps) => {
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

const NodeFormFields = observer((props: NodeFormProps) => {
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
                // Expanding types: Title, the copy note, placement, then the data form (Decision 4).
                <>
                    <TitleFields {...props} />
                    <CopyNote {...props} />
                    <PlacementField {...props} />
                    <DataFormColumn {...props} wrapper={dataFormWrapper} />
                </>
            ) : (
                // Other types keep the 7b order: the data form, then Title.
                <>
                    <CopyNote {...props} />
                    <DataFormColumn {...props} wrapper={dataFormWrapper} />
                    <TitleFields {...props} />
                </>
            )}
            {/* After the data form, before "Open in new tab" (7d Decision 8). */}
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
 * The content of the editor's right panel (Task 17 owns the panel itself): the selected node's
 * form (Decisions 4, 8, 9, 17, 19, 23).
 */
export const NodeFormPanel = observer(({ presenter }: NodeFormPanelProps) => {
    const { vm } = presenter.nodeForm;
    const { node } = vm;
    const fields = useRef<HTMLDivElement>(null);
    const focusErrorRequest = presenter.focusErrorRequest;
    // The request at mount counts as handled: selecting a node or a remount never moves the focus.
    const handledRequest = useRef(focusErrorRequest);
    // After a rejected save selected the first flagged node: its first wrapper with an issue, in
    // DOM order, takes the focus. No wrapper with an issue, no focus (answer 137).
    useEffect(() => {
        if (handledRequest.current === focusErrorRequest) {
            return;
        }
        handledRequest.current = focusErrorRequest;
        if (presenter.vm.readOnly || !fields.current) {
            return;
        }
        const { issueKeys } = presenter.nodeForm.vm;
        const wrappers = fields.current.querySelectorAll<HTMLElement>(FIELD_SELECTOR);
        for (const wrapper of wrappers) {
            const key = wrapper.dataset.nodeField ?? "";
            if (!issueKeys.includes(key)) {
                continue;
            }
            const control = wrapper.querySelector<HTMLElement>(ENABLED_FOCUS_SELECTOR);
            if (control) {
                control.focus();
                return;
            }
        }
    }, [presenter, focusErrorRequest]);
    if (!node) {
        return <EmptyState size={"sm"} title={EMPTY_TEXT} />;
    }
    const title = node.title || vm.typeLabel;
    const formProps: NodeFormProps = { presenter, node, vm };

    // `Card` takes the header the artboard draws: icon, title and type tag on one line, the
    // breadcrumb under them, the actions on the right. The node id sits under the card.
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
    // A list node: the form and its preview side by side, wrapping when narrow (Decision 9,
    // `NodeList` artboard); nothing sits under them. One frame for both, wide enough for the two
    // columns, so a wrapped preview has the form's width.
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
