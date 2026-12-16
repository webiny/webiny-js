import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { reaction } from "mobx";
import { toJS } from "mobx";
import { FormModelFactory } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import { jsonSchemaValueToFormData } from "@webiny/app-admin";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { RoutingStepConfig } from "~/admin/editor/domain/types.js";
import { StepAssignment } from "~/admin/editor/model/assignment/StepAssignment.js";
import { ReviewConfig } from "~/admin/editor/model/ReviewConfig.js";
import { EditorStepDraft } from "~/admin/editor/model/EditorStepDraft.js";
import { TestRoutingResult } from "~/admin/editor/model/testRouting/TestRoutingResult.js";
import type { TestRoutingInput } from "~/admin/editor/model/testRouting/TestRoutingInput.js";
import type { TestRoutingResultVm } from "~/admin/editor/model/testRouting/TestRoutingResultVm.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import { AutomationConfig } from "~/admin/editor/model/AutomationConfig.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import type { StepErrorTab } from "./StepDrawerLayout.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import { RoutingRuleList } from "~/admin/editor/model/rules/RoutingRuleList.js";
import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import { AI_FORM_MESSAGES } from "~/admin/editor/presentation/stepForm/aiFormMessages.js";
import { AiStepForm } from "~/admin/editor/presentation/stepForm/AiStepForm.js";
import { AutomationStepForm } from "~/admin/editor/presentation/stepForm/AutomationStepForm.js";
import { PeopleStepForm } from "~/admin/editor/presentation/stepForm/PeopleStepForm.js";
import type { SwitchAutomationConfirmationVm } from "~/admin/editor/presentation/stepForm/AutomationStepForm.js";
import type { AutomationWarnings } from "~/admin/editor/model/EditorStepDraft.js";
import { SettingsSchema } from "~/admin/editor/model/SettingsSchema.js";
import { StepFormPickerOption } from "~/admin/editor/presentation/stepForm/StepFormPickerOption.js";
import type { AiFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import type { AutomationFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import type { CommonFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import type { PeopleFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import { WorkflowEditorPresenter } from "~/admin/editor/presentation/editor/abstractions.js";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { StepDrawerPresenter as Abstraction } from "./abstractions.js";
import type { StepKind } from "~/admin/domain/workflow/StepType.js";
import type { StepAiModelsVm } from "./abstractions.js";
import type { StepAutomationsVm } from "./abstractions.js";
import type { TestRoutingVm } from "./abstractions.js";
import { TEST_ROUTING_MESSAGES } from "./testRoutingMessages.js";
import { TestRoutingState } from "./TestRoutingState.js";
import type { RuleErrorVm } from "./abstractions.js";
import { RuleIssues } from "./RuleIssues.js";
import { StepDrawerLayout } from "./StepDrawerLayout.js";
import { STEP_DRAWER_MESSAGES } from "./stepDrawerMessages.js";

const RULES_PATH = "assignment.rules";

interface MarkedField {
    path: string;
    message: string;
    value: string;
    field: string;
}

interface MarkedRule {
    ruleId: string;
    ruleField: RuleIssue["field"];
    message: string;
    value: string;
    field: string;
}

class StepDrawerPresenterImpl implements Abstraction.Interface {
    private stepId = "";
    private step: EditorStep | null = null;
    private kind: StepKind = "unknown";
    private form: FormModel.Interface | null = null;
    private topError: string | null = null;
    private pendingAutomationId: string | null = null;
    private storedSettings: unknown = undefined;
    private heldSettings: unknown = null;
    private settingsBaseline = "null";
    private aiQuery = "";
    private stopWatching: Array<() => void> = [];
    private markedFields: MarkedField[] = [];
    private markedRules: MarkedRule[] = [];
    private unplacedErrors: StepFieldError[] = [];
    private testRouting: TestRoutingState = TestRoutingState.initial();
    private testToken = 0;

    constructor(
        private formModelFactory: FormModelFactory.Interface,
        private editor: WorkflowEditorPresenter.Interface,
        private options: EditorOptionsPresenter.Interface,
        private referenceOptions: ReferenceOptionsPresenter.Interface
    ) {
        makeAutoObservable<
            StepDrawerPresenterImpl,
            | "formModelFactory"
            | "editor"
            | "options"
            | "referenceOptions"
            | "step"
            | "form"
            | "storedSettings"
            | "heldSettings"
            | "stopWatching"
            | "markedFields"
            | "markedRules"
            | "unplacedErrors"
            | "testRouting"
            | "testToken"
        >(this, {
            formModelFactory: false,
            editor: false,
            options: false,
            referenceOptions: false,
            step: observableRef,
            form: observableRef,
            storedSettings: observableRef,
            heldSettings: observableRef,
            stopWatching: false,
            markedFields: observableRef,
            markedRules: observableRef,
            unplacedErrors: observableRef,
            testRouting: observableRef,
            testToken: false
        });
    }

    get vm(): Abstraction.ViewModel {
        const step = this.step;
        const open = step !== null;

        let title = step ? step.title : "";
        const formTitle = this.getFieldText("title");
        if (formTitle !== null) {
            title = formTitle;
        }
        if (title.trim() === "") {
            title = STEP_DRAWER_MESSAGES.untitledStep;
        }

        let typeLabel = "";
        if (step !== null) {
            typeLabel = StepType.from(step.type, this.options.vm.stepTypes.items).label;
        }

        const readOnly = this.isReadOnly();
        const typeReadOnly = this.isTypeReadOnly();
        let licenceAlert: Abstraction.ViewModel["licenceAlert"] = null;
        if (this.kind === "ai" && typeReadOnly) {
            licenceAlert = {
                title: AI_FORM_MESSAGES.licenceTitle,
                text: AI_FORM_MESSAGES.licenceText
            };
        }

        let switchConfirmation: Abstraction.ViewModel["switchConfirmation"] = null;
        if (this.pendingAutomationId !== null) {
            switchConfirmation = this.getSwitchConfirmation(this.pendingAutomationId);
        }

        let notice: string | null = null;
        if (this.kind === "review" && typeReadOnly) {
            notice = STEP_DRAWER_MESSAGES.teamsOffNotice;
        }
        const ruleErrors = this.getRuleErrors();
        const liveIssues = this.getLiveIssues();
        const ruleIssues = RuleIssues.of(liveIssues, ruleErrors).withoutOverridden();

        return {
            open,
            kind: this.kind,
            typeLabel,
            title,
            subtitle: `${typeLabel} step · the type can’t be changed`,
            footerText: STEP_DRAWER_MESSAGES.footerText,
            doneLabel: STEP_DRAWER_MESSAGES.done,
            readOnly,
            licenceAlert,
            topError: this.topError,
            form: this.form ? this.form.vm : null,
            switchConfirmation,
            errorTab: this.getErrorTab(),
            notice,
            warnings: this.getWarnings(ruleIssues, ruleErrors, notice),
            ruleErrors,
            ruleIssues,
            testRouting: this.getTestRoutingVm(),
            assignment: { stepTeamIds: this.getSelectedTeamIds(), strategy: this.getStrategy() },
            selectedTeams: this.getSelectedTeams(),
            automations: this.getAutomationsVm(),
            aiModels: this.getAiModelsVm()
        };
    }

    retryOptions(): Promise<void> {
        return this.editor.retryOptions();
    }

    selectAutomation(id: string): void {
        this.requestAutomation(id);
    }

    searchAiModels(query: string): void {
        this.aiQuery = query;
    }

    open(stepId: string): void {
        this.reset();
        const step = this.editor.getStep(stepId);
        if (step === null) {
            return;
        }

        this.stepId = stepId;
        this.step = toJS(step);
        this.kind = StepType.from(step.type).kind;
        if (this.kind === "review" && !this.isReadOnly()) {
            this.referenceOptions.searchTeams("");
            this.referenceOptions.searchUsers("");
        }

        this.buildForm();
        this.applyStepErrors(this.editor.getStepFieldErrors(stepId));
        this.watch();
    }

    async done(): Promise<void> {
        const step = this.step;
        const form = this.form;
        if (step === null) {
            return;
        }
        if (form === null || this.isReadOnly()) {
            this.finish();
            return;
        }

        const colourUnchanged = this.getFieldText("color") === step.color;
        let colourValid = true;
        if (!colourUnchanged) {
            colourValid = await form.field("color").validate({ force: true });
        }
        if (this.step === null) {
            return;
        }
        if (!colourValid) {
            form.focusField("color");
            return;
        }

        this.apply();
        this.finish();
    }

    dismiss(): void {
        this.apply();
        this.finish();
    }

    close(): void {
        this.reset();
    }

    confirmSwitch(): void {
        const id = this.pendingAutomationId;
        this.setPendingAutomation(null);
        if (id !== null) {
            this.switchAutomation(id);
        }
    }

    cancelSwitch(): void {
        this.setPendingAutomation(null);
    }

    showErrorTab(): void {
        const form = this.form;
        const tab = this.getErrorTab();
        if (form === null || tab === null) {
            return;
        }
        const marked = this.markedFields.find(item => {
            return (
                StepDrawerLayout.errorTab([{ field: item.field, message: "", ruleId: null }]) ===
                tab
            );
        });
        if (marked !== undefined) {
            form.focusField(marked.path);
            return;
        }
        form.focusField(tab === "assignment" ? RULES_PATH : "title");
    }

    clearRuleError(ruleId: string): void {
        const remaining = this.markedRules.filter(marked => marked.ruleId !== ruleId);
        if (remaining.length === this.markedRules.length) {
            return;
        }
        this.markedRules = remaining;
        this.clearEditedMarks();
    }

    setTestRequester(id: string | null): void {
        this.testRouting = { ...this.testRouting, requesterId: id };
    }

    setTestFolder(id: string | null): void {
        this.testRouting = { ...this.testRouting, folderId: id };
    }

    async runTest(): Promise<void> {
        const step = this.step;
        const form = this.form;
        if (step === null || form === null) {
            return;
        }
        if (this.kind !== "review" || this.isReadOnly()) {
            return;
        }
        const requesterId = this.testRouting.requesterId;
        const folderId = this.testRouting.folderId;
        if (requesterId === null || this.testRouting.status === "running") {
            return;
        }
        this.testToken += 1;
        const token = this.testToken;
        try {
            const values = form.getData() as PeopleFormValues;
            const input = this.getTestRoutingInput(values);
            if (input === null) {
                return;
            }
            const patch = PeopleStepForm.toPatch(step, values);
            const draftStep: EditorStep = { ...step, ...patch };
            const stepInput = EditorStepDraft.from(draftStep).toInput();
            const config = ReviewConfig.read(stepInput.config);
            const stepConfig: RoutingStepConfig = {
                teams: config.teams,
                assignment: config.assignment ?? { ...StepAssignment.initial() }
            };

            this.startTest(TestRoutingResult.signature(input));
            const inspected = await this.editor.inspectRouting({
                stepConfig,
                requesterId,
                folderId
            });
            if (token !== this.testToken) {
                return;
            }
            if (inspected.isFail()) {
                this.failTest(TestRoutingState.failureMessage(inspected.error));
                return;
            }
            const inspection = inspected.value;
            const names = await this.editor.resolveInspectionNames(inspection);
            if (token !== this.testToken) {
                return;
            }
            const references = this.referenceOptions.vm.references;
            const result = TestRoutingResult.compose(inspection, {
                rules: input.rules,
                strategy: input.strategy,
                stepTeamIds: input.teams,
                references,
                names
            });
            this.finishTest(result);
        } catch {
            if (token === this.testToken) {
                this.failTest(TEST_ROUTING_MESSAGES.noResponse);
            }
        }
    }

    dispose(): void {
        this.reset();
    }

    private apply(): void {
        const step = this.step;
        const form = this.form;
        if (step === null || form === null || this.isReadOnly()) {
            return;
        }
        if (!form.isDirty) {
            return;
        }
        const patch = this.getPatch(step, form);
        this.editor.updateStep(this.stepId, patch);
    }

    private finish(): void {
        const wasOpen = this.step !== null;
        this.reset();
        if (wasOpen) {
            this.editor.closeStep();
        }
    }

    private reset(): void {
        for (const stop of this.stopWatching) {
            stop();
        }
        this.stopWatching = [];
        if (this.step !== null) {
            this.editor.setOpenStepEdited(false);
        }
        this.markedFields = [];
        this.markedRules = [];
        this.unplacedErrors = [];
        this.testToken += 1;
        this.testRouting = TestRoutingState.initial();
        this.stepId = "";
        this.step = null;
        this.kind = "unknown";
        this.form = null;
        this.topError = null;
        this.pendingAutomationId = null;
        this.storedSettings = undefined;
        this.heldSettings = null;
        this.settingsBaseline = "null";
        this.aiQuery = "";
    }

    private isTypeReadOnly(): boolean {
        if (this.step === null) {
            return false;
        }
        return this.editor.isStepReadOnly(this.stepId);
    }

    private isReadOnly(): boolean {
        if (this.step === null) {
            return false;
        }
        return this.isTypeReadOnly() || this.editor.isSaving();
    }

    private watch(): void {
        const stopDirty = reaction(
            () => (this.form ? this.form.isDirty : false),
            dirty => {
                if (dirty) {
                    this.clearTopError();
                }
            }
        );
        const stopEdited = reaction(
            () => (this.form ? this.form.isDirty : false),
            edited => this.editor.setOpenStepEdited(edited)
        );
        const stopDefinitions = reaction(
            () => {
                const automations = this.options.vm.automations;
                return automations.status === "ready" ? automations.items : null;
            },
            items => {
                if (items !== null && this.kind === "automation") {
                    this.rebuildAutomationForm();
                    this.restoreMarks();
                }
            }
        );
        const stopReadOnly = reaction(
            () => this.isReadOnly(),
            readOnly => {
                this.rebuildKeepingEdits();
                if (!readOnly && this.kind === "review") {
                    this.referenceOptions.searchTeams("");
                    this.referenceOptions.searchUsers("");
                }
            }
        );
        const stopMarked = reaction(
            () => (this.form ? JSON.stringify(this.form.getData()) : ""),
            () => this.clearEditedMarks()
        );

        const stopStep = reaction(
            () => this.editor.getStep(this.stepId) === null,
            gone => {
                if (gone) {
                    this.finish();
                }
            }
        );

        const stopMembers = reaction(
            () => this.getMemberSearchKey(),
            () => {
                if (this.kind === "review" && !this.isReadOnly()) {
                    const teamIds = this.getSelectedTeamIds();
                    this.referenceOptions.searchTargetMembers(teamIds, "");
                }
            },
            { fireImmediately: true }
        );

        this.stopWatching = [
            stopDirty,
            stopEdited,
            stopDefinitions,
            stopReadOnly,
            stopStep,
            stopMarked,
            stopMembers
        ];
    }

    private clearTopError(): void {
        this.topError = null;
    }

    private applyStepErrors(errors: StepFieldError[]): void {
        this.markedFields = [];
        this.markedRules = [];
        this.unplacedErrors = this.markErrors(errors);
        for (const error of this.unplacedErrors) {
            this.showTopError(error.message);
        }
    }

    private restoreMarks(): void {
        const form = this.form;
        if (form === null) {
            return;
        }
        const markedFields: MarkedField[] = [];
        const unplaced: StepFieldError[] = [...this.unplacedErrors];
        for (const marked of this.markedFields) {
            try {
                form.field(marked.path).setValidation({ isValid: false, message: marked.message });
                markedFields.push(marked);
            } catch {
                unplaced.push({ field: marked.field, message: marked.message, ruleId: null });
            }
        }
        this.markedFields = markedFields;
        this.unplacedErrors = this.markErrors(unplaced);
    }

    private markErrors(errors: StepFieldError[]): StepFieldError[] {
        const form = this.form;
        let focused = false;
        const markedFields: MarkedField[] = [...this.markedFields];
        const markedRules: MarkedRule[] = [...this.markedRules];
        const unplaced: StepFieldError[] = [];

        for (const error of errors) {
            const path = StepDrawerLayout.formFieldPath(error.field);
            if (path === null || form === null) {
                this.showTopError(error.message);
                continue;
            }
            let ruleMark: MarkedRule | null = null;
            if (path === RULES_PATH) {
                ruleMark = this.findRuleMark(error);
                if (ruleMark === null) {
                    this.showTopError(error.message);
                    continue;
                }
            }
            try {
                form.field(path).setValidation({ isValid: false, message: error.message });
                const value = this.readFieldJson(path);
                markedFields.push({ path, message: error.message, value, field: error.field });
                if (ruleMark !== null) {
                    markedRules.push(ruleMark);
                }
                if (!focused) {
                    form.focusField(path);
                    focused = true;
                }
            } catch {
                unplaced.push(error);
            }
        }
        this.markedFields = markedFields;
        this.markedRules = markedRules;
        return unplaced;
    }

    private findRuleMark(error: StepFieldError): MarkedRule | null {
        const ruleId = error.ruleId;
        if (ruleId === null) {
            return null;
        }
        const rule = this.getFormRules().find(item => item.id === ruleId);
        if (rule === undefined) {
            return null;
        }
        const ruleField = RuleIssues.errorField(error.field) ?? "target";
        return {
            ruleId,
            ruleField,
            message: error.message,
            field: error.field,
            value: RuleIssues.fieldJson(rule, ruleField)
        };
    }

    private clearEditedMarks(): void {
        const form = this.form;
        if (form === null) {
            return;
        }
        this.clearEditedRuleMarks();
        const remaining: MarkedField[] = [];
        for (const marked of this.markedFields) {
            if (this.isStillMarked(marked)) {
                remaining.push(marked);
                continue;
            }
            const field = form.field(marked.path);
            if (field.vm.validation.message === marked.message) {
                field.resetValidation();
            }
        }
        if (remaining.length !== this.markedFields.length) {
            this.markedFields = remaining;
        }
    }

    private clearEditedRuleMarks(): void {
        if (this.markedRules.length === 0) {
            return;
        }
        const rules = this.getFormRules();
        const remaining: MarkedRule[] = [];
        for (const marked of this.markedRules) {
            const rule = rules.find(item => item.id === marked.ruleId);
            if (
                rule !== undefined &&
                RuleIssues.fieldJson(rule, marked.ruleField) === marked.value
            ) {
                remaining.push(marked);
            }
        }
        if (remaining.length !== this.markedRules.length) {
            this.markedRules = remaining;
        }
    }

    private isStillMarked(marked: MarkedField): boolean {
        if (marked.path === RULES_PATH) {
            return this.markedRules.length > 0;
        }
        return this.readFieldJson(marked.path) === marked.value;
    }

    private getRuleErrors(): RuleErrorVm[] {
        if (this.isReadOnly()) {
            return [];
        }
        return this.markedRules.map(marked => {
            return { ruleId: marked.ruleId, field: marked.ruleField, message: marked.message };
        });
    }

    private getErrorTab(): StepErrorTab | null {
        const errors: StepFieldError[] = [];
        for (const marked of this.markedFields) {
            errors.push({ field: marked.field, message: marked.message, ruleId: null });
        }
        for (const marked of this.markedRules) {
            errors.push({ field: marked.field, message: marked.message, ruleId: marked.ruleId });
        }
        const tab = StepDrawerLayout.errorTab(errors);
        if (tab === "assignment" && this.isReadOnly()) {
            return null;
        }
        return tab;
    }

    private getLiveIssues(): RuleIssue[] {
        if (this.step === null || this.kind !== "review" || this.isReadOnly()) {
            return [];
        }
        const rules = this.getFormRules();
        const stepTeamIds = this.getSelectedTeamIds();
        const references = this.referenceOptions.vm.references;
        return RoutingRuleList.from(rules).issues({ stepTeamIds, references });
    }

    private getWarnings(
        issues: RuleIssue[],
        errors: RuleErrorVm[],
        notice: string | null
    ): StepWarningLine[] {
        if (this.step === null || notice !== null) {
            return [];
        }
        const sourceLines = this.editor.getStepWarnings(this.stepId);
        const base = sourceLines.filter(line => line.ruleId === undefined);
        const ruleIds = this.getFormRules().map(rule => rule.id);
        const ruleLines = RuleIssues.of(issues, errors).lines(ruleIds);
        return [...ruleLines, ...base];
    }

    private getFormRules(): RuleValue[] {
        if (this.form === null || this.kind !== "review") {
            return [];
        }
        const assignment = this.form.getData().assignment;
        if (!StepDrawerPresenterImpl.isRecord(assignment) || !Array.isArray(assignment.rules)) {
            return [];
        }
        const rules: RuleValue[] = assignment.rules;
        return rules;
    }

    private startTest(signature: string): void {
        this.testRouting = {
            ...this.testRouting,
            status: "running",
            result: null,
            errorMessage: null,
            signature
        };
    }

    private finishTest(result: TestRoutingResultVm): void {
        this.testRouting = { ...this.testRouting, status: "done", result, errorMessage: null };
    }

    private failTest(message: string): void {
        this.testRouting = {
            ...this.testRouting,
            status: "failed",
            result: null,
            errorMessage: message
        };
    }

    private getTestRoutingInput(values: PeopleFormValues): TestRoutingInput | null {
        if (this.kind !== "review") {
            return null;
        }
        const assignment = values.assignment ?? StepAssignment.initial();
        return {
            stepId: this.stepId,
            teams: values.teams ?? [],
            strategy: assignment.strategy,
            allowManualPick: assignment.allowManualPick,
            rules: assignment.rules,
            requesterId: this.testRouting.requesterId,
            folderId: this.testRouting.folderId
        };
    }

    private getTestRoutingVm(): TestRoutingVm | null {
        if (this.kind !== "review" || this.isReadOnly()) {
            return null;
        }
        if (this.form === null) {
            return null;
        }
        const values = this.form.getData() as PeopleFormValues;
        const input = this.getTestRoutingInput(values);
        if (input === null) {
            return null;
        }
        const currentSignature = TestRoutingResult.signature(input);
        return TestRoutingState.toVm({ state: this.testRouting, currentSignature });
    }

    private getMemberSearchKey(): string {
        return `${this.isReadOnly()}:${this.getSelectedTeamIds().join(",")}`;
    }

    private readFieldJson(path: string): string {
        if (this.form === null) {
            return "";
        }
        let current: unknown = this.form.getData();
        for (const part of path.split(".")) {
            if (typeof current !== "object" || current === null) {
                return "";
            }
            current = (current as Record<string, unknown>)[part];
        }
        return JSON.stringify(current ?? null);
    }

    private rebuildKeepingEdits(): void {
        if (this.step === null) {
            return;
        }
        if (this.kind === "automation") {
            this.rebuildAutomationForm();
            this.restoreMarks();
            return;
        }
        const previous = this.form;
        const data = previous ? previous.getData() : null;
        const dirty = previous ? previous.isDirty : false;
        this.buildForm();
        if (this.form !== null && data !== null) {
            this.form.setData(data, { dirty });
        }
        this.restoreMarks();
    }

    private showTopError(message: string): void {
        if (this.topError === null) {
            this.topError = message;
        }
    }

    private buildForm(): void {
        const step = this.step;
        if (step === null) {
            return;
        }

        if (this.kind === "automation") {
            const config = AutomationConfig.read(step.config);
            let automationId: string | null = null;
            if (config.automationId !== "") {
                automationId = config.automationId;
            }
            this.replaceAutomationForm(automationId, config.settings, false);
            return;
        }

        const readOnly = this.isReadOnly();
        let values: CommonFormValues | null = null;
        let form: FormModel.Interface | null = null;
        if (this.kind === "review") {
            values = PeopleStepForm.toFormData(step);
            const definition = PeopleStepForm.build({ readOnly });
            form = this.formModelFactory.create(definition);
        }
        if (this.kind === "ai") {
            values = AiStepForm.toFormData(step);
            const definition = AiStepForm.build({ readOnly });
            form = this.formModelFactory.create(definition);
        }
        if (values === null || form === null) {
            this.form = null;
            return;
        }

        form.setData(values, { dirty: false });
        this.form = form;
    }

    private replaceAutomationForm(
        automationId: string | null,
        settingsValue: unknown,
        dirty: boolean,
        typedSettings: unknown = null
    ): void {
        const step = this.step;
        if (step === null) {
            return;
        }

        const definition = this.findDefinition(automationId);
        this.heldSettings = definition === null ? typedSettings : null;
        const readOnly = this.isReadOnly();
        const formDefinition = AutomationStepForm.build({ definition, readOnly });
        const form = this.formModelFactory.create(formDefinition);
        const values: AutomationFormValues = AutomationStepForm.toFormData(step, definition);
        if (this.form !== null) {
            const previous = this.form.getData() as AutomationFormValues;
            values.title = previous.title;
            values.color = previous.color;
            values.description = previous.description;
            values.notifications = previous.notifications;
        }
        values.automationId = automationId;
        values.settings = null;
        if (definition !== null && definition.settingsSchema !== null) {
            values.settings = jsonSchemaValueToFormData(definition.settingsSchema, settingsValue);
            if (typedSettings !== null) {
                values.settings = typedSettings as AutomationFormValues["settings"];
            }
        }
        const previousBaseline = this.settingsBaseline;

        form.setData(values, { dirty });
        if (
            definition !== null &&
            SettingsSchema.read(definition.settingsSchema).hasTeamSetting() &&
            this.step !== null
        ) {
            this.referenceOptions.searchTeams("");
        }
        if (
            definition !== null &&
            SettingsSchema.read(definition.settingsSchema).hasUserSetting() &&
            this.step !== null
        ) {
            this.referenceOptions.searchUsers("");
        }
        this.storedSettings = settingsValue;
        this.form = form;
        this.settingsBaseline = this.getSettingsJson();
        if (typedSettings !== null) {
            this.settingsBaseline = previousBaseline;
        }
        if (dirty) {
            this.clearTopError();
        }
    }

    private rebuildAutomationForm(): void {
        const wasDirty = this.form ? this.form.isDirty : false;
        let typedSettings: unknown = null;
        if (this.form !== null) {
            typedSettings = this.form.getData().settings ?? this.heldSettings;
        }
        this.replaceAutomationForm(
            this.getFieldString("automationId"),
            this.storedSettings,
            wasDirty,
            typedSettings
        );
    }

    private findDefinition(id: string | null): AutomationDefinition | null {
        if (id === null || this.step === null) {
            return null;
        }
        const definitions = this.options.vm.automations.items;
        return definitions.find(definition => definition.id === id) ?? null;
    }

    private getPatch(step: EditorStep, form: FormModel.Interface): EditorStepPatch {
        if (this.kind === "automation") {
            const values = form.getData() as AutomationFormValues;
            const definition = this.findDefinition(values.automationId);
            return AutomationStepForm.toPatch(step, values, definition);
        }
        if (this.kind === "ai") {
            const values = form.getData() as AiFormValues;
            return AiStepForm.toPatch(step, values);
        }
        const values = form.getData() as PeopleFormValues;
        return PeopleStepForm.toPatch(step, values);
    }

    private getFieldString(name: string): string | null {
        if (this.form === null) {
            return null;
        }
        const data = this.form.getData();
        const value = data[name];
        if (typeof value === "string" && value !== "") {
            return value;
        }
        return null;
    }

    private getFieldText(name: string): string | null {
        if (this.form === null) {
            return null;
        }
        const data = this.form.getData();
        const value = data[name];
        if (typeof value === "string") {
            return value;
        }
        return null;
    }

    private getSettingTeamIds(): string[] {
        if (this.form === null || this.kind !== "automation") {
            return [];
        }
        const data = this.form.getData();
        const settings = data.settings;
        if (typeof settings !== "object" || settings === null) {
            return [];
        }
        return Object.values(settings).filter((value): value is string => {
            return typeof value === "string" && value !== "";
        });
    }

    private getSettingsJson(): string {
        if (this.form === null) {
            return "null";
        }
        const data = this.form.getData();
        return JSON.stringify(data.settings ?? null);
    }

    private getSelectedTeamIds(): string[] {
        if (this.form === null || this.kind !== "review") {
            return [];
        }
        const data = this.form.getData();
        if (Array.isArray(data.teams)) {
            return data.teams;
        }
        return [];
    }

    private getStrategy(): string | null {
        if (this.form === null || this.kind !== "review") {
            return null;
        }
        const assignment = this.form.getData().assignment;
        if (!StepDrawerPresenterImpl.isRecord(assignment)) {
            return null;
        }
        const strategy = assignment.strategy;
        return typeof strategy === "string" ? strategy : null;
    }

    private getSwitchConfirmation(nextId: string): SwitchAutomationConfirmationVm {
        const next = this.findDefinition(nextId);
        const currentId = this.getFieldString("automationId");
        const current = this.findDefinition(currentId);

        const nextName = next ? next.name : nextId;
        let currentName = currentId ?? "";
        if (current) {
            currentName = current.name;
        }
        return AutomationStepForm.switchConfirmation({ nextName, currentName });
    }

    private requestAutomation(id: string): void {
        if (this.isReadOnly() || id === this.getFieldString("automationId")) {
            return;
        }
        const hadSettings = SettingsSchema.isNonEmpty(this.storedSettings);
        const changed = this.getSettingsJson() !== this.settingsBaseline;
        if (hadSettings || changed) {
            this.setPendingAutomation(id);
            return;
        }
        this.switchAutomation(id);
    }

    private switchAutomation(id: string): void {
        this.replaceAutomationForm(id, undefined, true);
        this.markedFields = this.markedFields.filter(
            marked => !marked.path.startsWith("settings.")
        );
        this.unplacedErrors = this.unplacedErrors.filter(error => {
            return !error.field.startsWith("config.settings");
        });
    }

    private setPendingAutomation(id: string | null): void {
        this.pendingAutomationId = id;
    }

    private getSelectedTeams(): PickerOption[] {
        const heldIds = [...this.getSelectedTeamIds(), ...this.getSettingTeamIds()];
        const known = this.referenceOptions.vm.teams.known;
        return known.filter(team => heldIds.includes(team.id)).map(StepFormPickerOption.forTeam);
    }

    private getAutomationsVm(): StepAutomationsVm {
        if (this.step === null) {
            return {
                cards: [],
                emptyText: AutomationStepForm.emptyText(null),
                warning: null,
                settingsWarning: null
            };
        }
        const options = this.options.vm.automations;
        const namespace = this.editor.getNamespace();
        const selectedId = this.getFieldString("automationId");

        let warnings: AutomationWarnings = { warning: null, settingsWarning: null };
        if (options.status === "ready") {
            warnings = EditorStepDraft.automationWarnings({
                definitions: options.items,
                selectedId,
                storedSettings: this.storedSettings,
                settingsPristine: this.getSettingsJson() === this.settingsBaseline
            });
        }

        return {
            cards: AutomationStepForm.cards({ definitions: options.items, namespace, selectedId }),
            emptyText: AutomationStepForm.emptyText(namespace),
            warning: warnings.warning,
            settingsWarning: warnings.settingsWarning
        };
    }

    private getAiModelsVm(): StepAiModelsVm {
        const options = this.options.vm.aiModels;
        return AiStepForm.modelOptions({
            models: options.items,
            loaded: options.status === "ready" && !this.isReadOnly(),
            query: this.aiQuery,
            selectedId: this.getFieldString("model")
        });
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}

export const StepDrawerPresenter = Abstraction.createImplementation({
    implementation: StepDrawerPresenterImpl,
    dependencies: [
        FormModelFactory,
        WorkflowEditorPresenter,
        EditorOptionsPresenter,
        ReferenceOptionsPresenter
    ]
});
