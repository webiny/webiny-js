import { createAbstraction } from "@webiny/feature/admin";
import type { FormModel } from "@webiny/app-admin";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { StepErrorTab } from "~/admin/editor/model/EditorStepDraft.js";
import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { SwitchAutomationConfirmationVm } from "~/admin/editor/presentation/stepForm/AutomationStepForm.js";
import type { TestRoutingResultVm } from "~/admin/editor/model/testRouting/TestRoutingResultVm.js";
import type { TestRoutingStatus } from "./TestRoutingState.js";
import type { StepKind } from "~/admin/domain/workflow/StepType.js";

export interface StepDrawerAlertVm {
    title: string;
    text: string;
}

export interface RuleErrorVm {
    ruleId: string;
    field: RuleIssue["field"];
    message: string;
}

export interface TestRoutingVm {
    requesterId: string | null;
    folderId: string | null;
    canRun: boolean;
    hint: string | null;
    buttonLabel: "Test routing" | "Testing…";
    status: TestRoutingStatus;
    stale: boolean;
    result: TestRoutingResultVm | null;
    errorMessage: string | null;
}

export interface StepAssignmentVm {
    stepTeamIds: string[];
    strategy: string | null;
}

export interface AutomationCardVm {
    id: string;
    name: string;
    description: string | null;
}

export interface StepAutomationsVm {
    cards: AutomationCardVm[];
    emptyText: string;
    warning: string | null;
    settingsWarning: string | null;
}

export interface StepAiModelsVm {
    options: PickerOption[];
    selected: PickerOption | null;
    empty: boolean;
}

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
    errorTab: StepErrorTab | null;
    notice: string | null;
    warnings: StepWarningLine[];
    ruleErrors: RuleErrorVm[];
    ruleIssues: RuleIssue[];
    testRouting: TestRoutingVm | null;
    assignment: StepAssignmentVm;
    selectedTeams: PickerOption[];
    automations: StepAutomationsVm;
    aiModels: StepAiModelsVm;
}

export interface IStepDrawerPresenter {
    readonly vm: IStepDrawerViewModel;
    open(stepId: string): void;
    done(): Promise<void>;
    dismiss(): void;
    close(): void;
    confirmSwitch(): void;
    cancelSwitch(): void;
    showErrorTab(): void;
    clearRuleError(ruleId: string): void;
    setTestRequester(id: string | null): void;
    setTestFolder(id: string | null): void;
    runTest(): Promise<void>;
    retryOptions(): Promise<void>;
    selectAutomation(id: string): void;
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
