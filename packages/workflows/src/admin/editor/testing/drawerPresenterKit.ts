import { Container } from "@webiny/di";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/feature.js";
import { DefaultRuntimeConfig } from "@webiny/app/features/runtimeConfig/RuntimeConfig.js";
import { FormModelFeature } from "@webiny/app-admin/features/formModel/feature.js";
import { IdentityContextFeature } from "@webiny/app-admin/features/security/IdentityContext/feature.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import type { StepDrawerPresenter } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { StepDrawerPresenterFeature } from "~/admin/editor/presentation/stepDrawer/feature.js";
import type { AssignmentFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import { WorkflowEditorPresenter } from "~/admin/editor/presentation/editor/abstractions.js";
import { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { FakeEditorOptionsPresenter } from "./fakeEditorOptionsPresenter.js";
import { FakeEditorPresenter } from "./fakeEditorPresenter.js";
import { FakeReferenceOptionsPresenter } from "./fakeReferenceOptionsPresenter.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { createRoutingStep } from "~/admin/editor/testing/routingStepFixtures.js";
import { createStoredRule } from "~/admin/editor/testing/routingStepFixtures.js";

export interface DrawerSetup {
    presenter: StepDrawerPresenter.Interface;
    editor: FakeEditorPresenter;
    editorOptions: FakeEditorOptionsPresenter;
    referenceOptions: FakeReferenceOptionsPresenter;
    container: Container;
}

export const createDrawerSetup = (
    steps: EditorStep[],
    configure?: (setup: DrawerSetup) => void
): DrawerSetup => {
    const container = new Container();
    // The drawer renders `DeveloperMode`, which reads `RuntimeConfig` from the container.
    RuntimeConfigFeature.register(container, new DefaultRuntimeConfig({}));
    IdentityContextFeature.register(container);
    FormModelFeature.register(container);
    StepDrawerPresenterFeature.register(container);
    const editor = new FakeEditorPresenter(steps);
    const editorOptions = new FakeEditorOptionsPresenter();
    const referenceOptions = new FakeReferenceOptionsPresenter();
    container.registerInstance(WorkflowEditorPresenter, editor);
    container.registerInstance(EditorOptionsPresenter, editorOptions);
    container.registerInstance(ReferenceOptionsPresenter, referenceOptions);
    const presenter = StepDrawerPresenterFeature.resolve(container).presenter;
    const setup: DrawerSetup = { presenter, editor, editorOptions, referenceOptions, container };
    if (configure) {
        configure(setup);
    }
    return setup;
};

export const createTwoRulesStep = (): EditorStep => {
    return createRoutingStep([
        createStoredRule({ id: "r-1", target: { type: "user", id: "user-1" } }),
        createStoredRule({ id: "r-2", target: { type: "user", id: "user-2" } })
    ]);
};

export const getActiveTab = (presenter: StepDrawerPresenter.Interface): string | null => {
    const form = presenter.vm.form;
    if (form === null) {
        return null;
    }
    for (const node of form.layout) {
        if (node.type === "tabs") {
            return node.activeTabId;
        }
    }
    return null;
};

export const setActiveTab = (presenter: StepDrawerPresenter.Interface, id: string): void => {
    const form = presenter.vm.form;
    if (form === null) {
        return;
    }
    for (const node of form.layout) {
        if (node.type === "tabs") {
            node.setActiveTab(id);
        }
    }
};

export const withTarget = (rule: RuleValue, type: "user" | "team", id: string): RuleValue => {
    return { ...rule, target: { type, id } };
};

export const editRules = (
    presenter: StepDrawerPresenter.Interface,
    update: (rules: RuleValue[]) => RuleValue[]
): void => {
    const form = presenter.vm.form;
    if (form === null) {
        throw new Error("The form is not open.");
    }
    const data = form.getData();
    const assignment = data.assignment as AssignmentFormValues;
    form.setData(
        { ...data, assignment: { ...assignment, rules: update(assignment.rules) } },
        { dirty: true }
    );
};

export const editAssignment = (
    presenter: StepDrawerPresenter.Interface,
    patch: Partial<AssignmentFormValues>
): void => {
    const form = presenter.vm.form;
    if (form === null) {
        throw new Error("The form is not open.");
    }
    const data = form.getData();
    const assignment = data.assignment as AssignmentFormValues;
    form.setData({ ...data, assignment: { ...assignment, ...patch } }, { dirty: true });
};

export const editTeams = (presenter: StepDrawerPresenter.Interface, teams: string[]): void => {
    const form = presenter.vm.form;
    if (form === null) {
        throw new Error("The form is not open.");
    }
    form.setData({ ...form.getData(), teams }, { dirty: true });
};

export const deletedUser = (id: string) => {
    return createRuleReferences({ users: [{ id, label: "Deleted user", state: "deleted" }] });
};
