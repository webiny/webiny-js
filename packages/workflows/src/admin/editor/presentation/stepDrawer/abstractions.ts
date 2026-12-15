import { createAbstraction } from "@webiny/feature/admin";
import type { FormModel } from "@webiny/app-admin";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { StepErrorTab } from "~/admin/editor/model/getStepErrorTab.js";
import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { SwitchAutomationConfirmationVm } from "~/admin/editor/presentation/stepForm/buildSwitchConfirmation.js";
import type { TestRoutingResultVm } from "~/admin/editor/model/testRouting/TestRoutingResultVm.js";
import type { TestRoutingStatus } from "./TestRoutingState.js";
import type { StepKind } from "~/admin/domain/workflow/StepType.js";

// `review` is the People type (D98); any other type id is unknown and shown read-only (R270).

export interface StepDrawerAlertVm {
    title: string;
    text: string;
}

// A server or Save error on one rule, ready for the rule card (R303).
export interface RuleErrorVm {
    ruleId: string;
    field: RuleIssue["field"];
    message: string;
}

// The Test routing tab's state, render-ready (R300).
export interface TestRoutingVm {
    requesterId: string | null;
    folderId: string | null;
    canRun: boolean;
    // `Choose a requester to test.` without a requester, else null.
    hint: string | null;
    buttonLabel: "Test routing" | "Testing…";
    status: TestRoutingStatus;
    // A done result whose configuration or inputs changed since the run.
    stale: boolean;
    result: TestRoutingResultVm | null;
    // `Could not test routing: …` after a failed run, else null.
    errorMessage: string | null;
}

/*
 * What a People step's rule list and pickers need of the step as the form holds it now (R293): a
 * layout element or a field renderer cannot read a sibling field, so the drawer exposes it.
 */
export interface StepAssignmentVm {
    // The ids of the reviewing teams, as the `teams` field holds them now.
    stepTeamIds: string[];
    // The `assignment.strategy` field's value; null for a stored strategy the editor does not know.
    strategy: string | null;
}

export interface AutomationCardVm {
    id: string;
    name: string;
    description: string | null;
}

// The automation field's cards and warnings for the step as the form holds it now.
export interface StepAutomationsVm {
    // The definitions covering the workflow's model (R274).
    cards: AutomationCardVm[];
    // The reason shown instead of the cards when there are none.
    emptyText: string;
    // `The automation “{name}” no longer exists.` or null.
    warning: string | null;
    // `Saved settings no longer validate: {error}` or null (QBZ-13).
    settingsWarning: string | null;
}

// The model picker's options over the loaded list, for the stored model and the typed search.
export interface StepAiModelsVm {
    options: PickerOption[];
    // The stored model, also when it is retired (QBZ-8) or the list failed.
    selected: PickerOption | null;
    // The list loaded and has no model.
    empty: boolean;
}

// Render-ready (R234).
export interface IStepDrawerViewModel {
    open: boolean;
    kind: StepKind;
    typeLabel: string;
    title: string;
    subtitle: string;
    footerText: string;
    doneLabel: string;
    readOnly: boolean;
    licenceAlert: StepDrawerAlertVm | null;
    topError: string | null;
    form: FormModel.FormVM | null;
    switchConfirmation: SwitchAutomationConfirmationVm | null;
    // The tab that holds an error, or null (R302): the view shows the banner when it is not the open tab.
    errorTab: StepErrorTab | null;
    // `This step needs teams, which are not enabled. It can't be edited.` for a People step while teams are off.
    notice: string | null;
    // The `Check this step` lines: the step's warnings and the live `Rule {n}: ` lines (R312).
    warnings: StepWarningLine[];
    // Server and Save errors on rules, by rule (R303).
    ruleErrors: RuleErrorVm[];
    // The live issues of the rules in the form: errors and warnings (R299).
    ruleIssues: RuleIssue[];
    // The Test routing tab of a People step; null for any other step and for a read-only one (R300).
    testRouting: TestRoutingVm | null;
    assignment: StepAssignmentVm;
    // The known teams a team field of the form holds, with their labels.
    selectedTeams: PickerOption[];
    automations: StepAutomationsVm;
    aiModels: StepAiModelsVm;
}

export interface IStepDrawerPresenter {
    readonly vm: IStepDrawerViewModel;
    open(stepId: string): void;
    // Applies the form to the draft and closes through the editor's `closeStep()`; stays open on an unfinished hex colour.
    done(): Promise<void>;
    // The X, Escape and the scrim: the same, without the hex block (an unfinished hex keeps the old colour).
    dismiss(): void;
    // Closes without applying and without telling the editor; the view uses it when its `stepId` is null.
    close(): void;
    confirmSwitch(): void;
    cancelSwitch(): void;
    // Activates the tab that holds an error (the banner's Show, R302).
    showErrorTab(): void;
    // Clears the server errors of one rule (the rule list calls it when the rule is removed).
    clearRuleError(ruleId: string): void;
    // The Test routing inputs (R315) and the run (R300).
    setTestRequester(id: string | null): void;
    setTestFolder(id: string | null): void;
    runTest(): Promise<void>;
    // Reloads every option list and the team names of the open workflow.
    retryOptions(): Promise<void>;
    // A click on an automation card: switches at once, or asks to confirm when settings would be lost (QBZ-14).
    selectAutomation(id: string): void;
    // The model picker's search over the loaded list.
    searchAiModels(query: string): void;
    dispose(): void;
}

export const StepDrawerPresenter = createAbstraction<IStepDrawerPresenter>(
    "Workflows/Editor/StepDrawerPresenter"
);

export namespace StepDrawerPresenter {
    export type Interface = IStepDrawerPresenter;
    export type ViewModel = IStepDrawerViewModel;
}
