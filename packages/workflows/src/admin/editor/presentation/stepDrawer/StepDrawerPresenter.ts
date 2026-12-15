import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { reaction } from "mobx";
import { toJS } from "mobx";
import { FormModelFactory } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import { jsonSchemaValueToFormData } from "@webiny/app-admin";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";
import type { RoutingStepConfig } from "~/admin/editor/domain/types.js";
import { createDefaultAssignment } from "~/admin/editor/model/createDefaultAssignment.js";
import { readReviewConfig } from "~/admin/editor/model/readReviewConfig.js";
import { toStepInput } from "~/admin/editor/model/toStepInput.js";
import { composeTestRoutingResult } from "~/admin/editor/model/testRouting/composeTestRoutingResult.js";
import { getTestRoutingSignature } from "~/admin/editor/model/testRouting/getTestRoutingSignature.js";
import type { TestRoutingInput } from "~/admin/editor/model/testRouting/TestRoutingInput.js";
import type { TestRoutingResultVm } from "~/admin/editor/model/testRouting/TestRoutingResultVm.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import { readAutomationConfig } from "~/admin/editor/model/readAutomationConfig.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import { getStepErrorTab } from "~/admin/editor/model/getStepErrorTab.js";
import type { StepErrorTab } from "~/admin/editor/model/getStepErrorTab.js";
import { isRecord } from "~/admin/editor/model/isRecord.js";
import type { RuleValue } from "~/admin/editor/model/assignment/RuleValue.js";
import { getRuleIssues } from "~/admin/editor/model/rules/getRuleIssues.js";
import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import { hasUserSetting } from "~/admin/editor/presentation/stepForm/hasUserSetting.js";
import { AI_FORM_MESSAGES } from "~/admin/editor/presentation/stepForm/aiFormMessages.js";
import { buildAiStepForm } from "~/admin/editor/presentation/stepForm/buildAiStepForm.js";
import { buildAutomationStepForm } from "~/admin/editor/presentation/stepForm/buildAutomationStepForm.js";
import { buildPeopleStepForm } from "~/admin/editor/presentation/stepForm/buildPeopleStepForm.js";
import { buildSwitchConfirmation } from "~/admin/editor/presentation/stepForm/buildSwitchConfirmation.js";
import type { SwitchAutomationConfirmationVm } from "~/admin/editor/presentation/stepForm/buildSwitchConfirmation.js";
import { createEmptyStepFormOptions } from "~/admin/editor/presentation/stepForm/createEmptyStepFormOptions.js";
import { getAiFormData } from "~/admin/editor/presentation/stepForm/getAiFormData.js";
import { getAiModelOptions } from "~/admin/editor/presentation/stepForm/getAiModelOptions.js";
import { getAiStepPatch } from "~/admin/editor/presentation/stepForm/getAiStepPatch.js";
import { getAutomationCards } from "~/admin/editor/presentation/stepForm/getAutomationCards.js";
import { getAutomationEmptyText } from "~/admin/editor/presentation/stepForm/getAutomationEmptyText.js";
import { getAutomationFormData } from "~/admin/editor/presentation/stepForm/getAutomationFormData.js";
import { getAutomationStepPatch } from "~/admin/editor/presentation/stepForm/getAutomationStepPatch.js";
import { getAutomationWarnings } from "~/admin/editor/model/getAutomationWarnings.js";
import type { AutomationWarnings } from "~/admin/editor/model/getAutomationWarnings.js";
import { getPeopleFormData } from "~/admin/editor/presentation/stepForm/getPeopleFormData.js";
import { hasTeamSetting } from "~/admin/editor/presentation/stepForm/hasTeamSetting.js";
import { getPeopleStepPatch } from "~/admin/editor/presentation/stepForm/getPeopleStepPatch.js";
import { isNonEmptySettings } from "~/admin/editor/model/isNonEmptySettings.js";
import { toTeamPickerOption } from "~/admin/editor/presentation/stepForm/toTeamPickerOption.js";
import type { AiFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import type { AutomationFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import type { CommonFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import type { PeopleFormValues } from "~/admin/editor/presentation/stepForm/StepFormData.js";
import type { StepFormOptions } from "~/admin/editor/presentation/stepForm/StepFormOptions.js";
import { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { StepDrawerPresenter as Abstraction } from "./abstractions.js";
import type { StepDrawerSource } from "./abstractions.js";
import type { StepKind } from "~/admin/domain/workflow/StepType.js";
import type { TestRoutingVm } from "./abstractions.js";
import { buildTestRoutingVm } from "./buildTestRoutingVm.js";
import { getTestRoutingFailureMessage } from "./getTestRoutingFailureMessage.js";
import { TEST_ROUTING_MESSAGES } from "./testRoutingMessages.js";
import { createTestRoutingState } from "./TestRoutingState.js";
import type { TestRoutingState } from "./TestRoutingState.js";
import type { RuleErrorVm } from "./abstractions.js";
import { dropOverriddenIssues } from "./dropOverriddenIssues.js";
import { getFormFieldPath } from "./getFormFieldPath.js";
import { getRuleErrorField } from "./getRuleErrorField.js";
import { getRuleFieldJson } from "./getRuleFieldJson.js";
import { getRuleLines } from "./getRuleLines.js";
import { STEP_DRAWER_MESSAGES } from "./stepDrawerMessages.js";

// The form field that carries the rule list and the Assignment tab's error mark (R293, R302).
const RULES_PATH = "assignment.rules";

// A field marked with a step error, the value it had when it was marked and the error's server field.
interface MarkedField {
    path: string;
    message: string;
    value: string;
    field: string;
}

// A rule error: the rule, the field of the card it shows under, and that field's value when marked.
interface MarkedRule {
    ruleId: string;
    ruleField: RuleIssue["field"];
    message: string;
    value: string;
    field: string;
}

class StepDrawerPresenterImpl implements Abstraction.Interface {
    private source: StepDrawerSource | null = null;
    private stepId = "";
    private step: EditorStep | null = null;
    private kind: StepKind = "unknown";
    private form: FormModel.Interface | null = null;
    private topError: string | null = null;
    private pendingAutomationId: string | null = null;
    private storedSettings: unknown = undefined;
    // Typed settings kept while their definition is missing (the list reloads), for the next rebuild.
    private heldSettings: unknown = null;
    private settingsBaseline = "null";
    private aiQuery = "";
    private stopWatching: Array<() => void> = [];
    private markedFields: MarkedField[] = [];
    private markedRules: MarkedRule[] = [];
    // The step's errors whose field the form does not have yet (an automation's settings before its definition).
    private unplacedErrors: StepFieldError[] = [];
    // The Test routing state of the open step and the token of its latest run (R300).
    private testRouting: TestRoutingState = createTestRoutingState();
    private testToken = 0;

    constructor(
        private formModelFactory: FormModelFactory.Interface,
        private options: EditorOptionsPresenter.Interface,
        private referenceOptions: ReferenceOptionsPresenter.Interface
    ) {
        makeAutoObservable<
            StepDrawerPresenterImpl,
            | "formModelFactory"
            | "options"
            | "referenceOptions"
            | "source"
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
            options: false,
            referenceOptions: false,
            source: observableRef,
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
        const source = this.source;
        const step = this.step;
        const open = source !== null && step !== null;

        let title = step ? step.title : "";
        const formTitle = this.getFieldText("title");
        if (formTitle !== null) {
            title = formTitle;
        }
        if (title.trim() === "") {
            title = STEP_DRAWER_MESSAGES.untitledStep;
        }

        let typeLabel = "";
        if (source !== null && step !== null) {
            typeLabel = StepType.from(step.type, this.options.vm.stepTypes.items).label;
        }

        const readOnly = this.isReadOnly();
        // The licence alert and the teams notice belong to the step type, not to a save in flight.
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
        const ruleIssues = dropOverriddenIssues(liveIssues, ruleErrors);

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
            testRouting: this.getTestRoutingVm()
        };
    }

    get formOptions(): StepFormOptions {
        const source = this.source;
        if (source === null) {
            return createEmptyStepFormOptions();
        }

        const options = this.options.vm;
        const teamOptions = this.referenceOptions.vm.teams;
        const namespace = source.getNamespace();
        const automationId = this.getFieldString("automationId");
        const readOnly = this.isReadOnly();

        let warnings: AutomationWarnings = { warning: null, settingsWarning: null };
        if (options.automations.status === "ready") {
            warnings = getAutomationWarnings({
                definitions: options.automations.items,
                selectedId: automationId,
                storedSettings: this.storedSettings,
                settingsPristine: this.getSettingsJson() === this.settingsBaseline
            });
        }

        const models = getAiModelOptions({
            models: options.aiModels.items,
            loaded: options.aiModels.status === "ready" && !readOnly,
            query: this.aiQuery,
            selectedId: this.getFieldString("model")
        });

        // Every known team a team field holds: the People list, or a `ui: "team"` setting (R284).
        const heldIds = [...this.getSelectedTeamIds(), ...this.getSettingTeamIds()];
        const selectedTeams = teamOptions.known.filter(team => heldIds.includes(team.id));
        const stepTeamIds = this.getSelectedTeamIds();
        const userOptions = this.referenceOptions.vm.users;
        const memberOptions = this.referenceOptions.getTargetMembers(stepTeamIds);
        const folderOptions = this.referenceOptions.vm.folders;
        const references = this.referenceOptions.vm.references;
        const referencesStatus = this.referenceOptions.vm.referencesStatus;

        return {
            ...createEmptyStepFormOptions(),
            teams: {
                loading: teamOptions.loading,
                failed: teamOptions.failed,
                retry: () => {
                    void this.referenceOptions.retryTeams();
                },
                options: teamOptions.results.map(toTeamPickerOption),
                selected: selectedTeams.map(toTeamPickerOption),
                search: query => this.referenceOptions.searchTeams(query)
            },
            transports: {
                loading: options.transports.status === "loading",
                failed: options.transports.status === "failed",
                retry: () => {
                    void source.retryOptions();
                },
                options: options.transports.items.map(transport => {
                    return {
                        id: transport.id,
                        title: transport.title,
                        description: transport.description
                    };
                })
            },
            automations: {
                loading: options.automations.status === "loading",
                failed: options.automations.status === "failed",
                retry: () => {
                    void source.retryOptions();
                },
                options: getAutomationCards({
                    definitions: options.automations.items,
                    namespace,
                    selectedId: automationId
                }),
                emptyText: getAutomationEmptyText(namespace),
                warning: warnings.warning,
                settingsWarning: warnings.settingsWarning,
                select: id => this.requestAutomation(id)
            },
            aiModels: {
                loading: options.aiModels.status === "loading",
                failed: options.aiModels.status === "failed",
                retry: () => {
                    void source.retryOptions();
                },
                options: models.options,
                selected: models.selected,
                empty: models.empty,
                search: query => this.searchAiModels(query)
            },
            aiTools: {
                loading: options.aiTools.status === "loading",
                failed: options.aiTools.status === "failed",
                retry: () => {
                    void source.retryOptions();
                },
                options: options.aiTools.items.map(tool => {
                    return {
                        name: tool.name,
                        label: tool.label,
                        summary: tool.summary,
                        changesContent: tool.changesContent
                    };
                })
            },
            assignment: { stepTeamIds, strategy: this.getStrategy() },
            users: {
                loading: userOptions.loading,
                failed: userOptions.failed,
                retry: () => this.referenceOptions.retryUsers(),
                items: userOptions.items,
                selected: userOptions.selected,
                searchUsers: query => this.referenceOptions.searchUsers(query)
            },
            targetMembers: {
                loading: memberOptions.loading,
                failed: memberOptions.failed,
                retry: () => this.referenceOptions.retryTargetMembers(stepTeamIds),
                items: memberOptions.items,
                selected: memberOptions.selected,
                searchTargetMembers: (teamIds, search) => {
                    this.referenceOptions.searchTargetMembers(teamIds, search);
                }
            },
            folders: {
                loading: folderOptions.loading,
                failed: folderOptions.failed,
                // `retryReferences` loads a failed folder list again and resolves what is left.
                retry: () => this.referenceOptions.retryReferences(),
                items: folderOptions.items,
                folderType: this.referenceOptions.vm.folderType
            },
            references: {
                references,
                loading: referencesStatus.loading,
                failed: referencesStatus.failed,
                retry: () => this.referenceOptions.retryReferences()
            }
        };
    }

    open(source: StepDrawerSource, stepId: string): void {
        this.reset();
        const step = source.getStep(stepId);
        if (step === null) {
            return;
        }

        this.source = source;
        this.stepId = stepId;
        this.step = toJS(step);
        this.kind = StepType.from(step.type).kind;
        if (this.kind === "review" && !this.isReadOnly()) {
            this.referenceOptions.searchTeams("");
            this.referenceOptions.searchUsers("");
        }

        this.buildForm();
        this.applyStepErrors(source.getStepFieldErrors(stepId));
        this.watch();
    }

    async done(): Promise<void> {
        const source = this.source;
        const form = this.form;
        if (source === null) {
            return;
        }
        if (form === null || this.isReadOnly()) {
            this.finish();
            return;
        }

        // An unfinished hex stays in the field and never reaches the draft (R273): keep the drawer
        // open. The loaded colour is not checked: a value stored through the API (e.g. `#fff`) is
        // kept as it is, as Save keeps it.
        const step = this.step;
        const colourUnchanged = step !== null && this.getFieldText("color") === step.color;
        const colourValid = colourUnchanged
            ? true
            : await form.field("color").validate({ force: true });
        if (this.source !== source) {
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
            return getStepErrorTab([{ field: item.field, message: "", ruleId: null }]) === tab;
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
        const source = this.source;
        const step = this.step;
        const form = this.form;
        if (source === null || step === null || form === null) {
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
            // The configuration on screen, as Save would send it (R300).
            const patch = getPeopleStepPatch(step, values);
            const draftStep: EditorStep = { ...step, ...patch };
            const stepInput = toStepInput(draftStep);
            const config = readReviewConfig(stepInput.config);
            const stepConfig: RoutingStepConfig = {
                teams: config.teams,
                // The spread gives a plain object type, which is assignable to the record.
                assignment: config.assignment ?? { ...createDefaultAssignment() }
            };

            this.startTest(getTestRoutingSignature(input));
            const inspected = await source.inspectRouting({ stepConfig, requesterId, folderId });
            if (token !== this.testToken) {
                return;
            }
            if (inspected.isFail()) {
                this.failTest(getTestRoutingFailureMessage(inspected.error));
                return;
            }
            const inspection = inspected.value;
            const names = await source.resolveInspectionNames(inspection);
            if (token !== this.testToken) {
                return;
            }
            const references = this.referenceOptions.vm.references;
            const result = composeTestRoutingResult(inspection, {
                rules: input.rules,
                strategy: input.strategy,
                stepTeamIds: input.teams,
                references,
                names
            });
            this.finishTest(result);
        } catch {
            // Reading the form or composing the result failed: shown as no answer.
            if (token === this.testToken) {
                this.failTest(TEST_ROUTING_MESSAGES.noResponse);
            }
        }
    }

    dispose(): void {
        this.reset();
    }

    // Writes the edited form to the editor; nothing when it was not edited or the step is read-only.
    private apply(): void {
        const source = this.source;
        const step = this.step;
        const form = this.form;
        if (source === null || step === null || form === null || this.isReadOnly()) {
            return;
        }
        if (!form.isDirty) {
            return;
        }
        const patch = this.getPatch(step, form);
        source.updateStep(this.stepId, patch);
    }

    // Closes and tells the editor, so `vm.openStepId` becomes null (R284).
    private finish(): void {
        const source = this.source;
        this.reset();
        if (source !== null) {
            source.closeStep();
        }
    }

    private reset(): void {
        for (const stop of this.stopWatching) {
            stop();
        }
        this.stopWatching = [];
        // The edits of the step that closes no longer count as unsaved (applied or dropped).
        if (this.source !== null) {
            this.source.setOpenStepEdited(false);
        }
        this.markedFields = [];
        this.markedRules = [];
        this.unplacedErrors = [];
        this.testToken += 1;
        this.testRouting = createTestRoutingState();
        this.source = null;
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

    // Read-only by the step's type or licence (R270, R275, R309).
    private isTypeReadOnly(): boolean {
        if (this.source === null || this.step === null) {
            return false;
        }
        return this.source.isStepReadOnly(this.stepId);
    }

    // The step's type, or a save in flight: the editor ignores edits then, so the fields are disabled.
    private isReadOnly(): boolean {
        if (this.source === null || this.step === null) {
            return false;
        }
        return this.isTypeReadOnly() || this.source.isSaving();
    }

    private watch(): void {
        const source = this.source;
        if (source === null) {
            return;
        }

        // The first edit clears the message at the top (QBZ-11).
        const stopDirty = reaction(
            () => (this.form ? this.form.isDirty : false),
            dirty => {
                if (dirty) {
                    this.clearTopError();
                }
            }
        );
        // The editor counts edits not yet applied as unsaved, so its leave guard covers them.
        const stopEdited = reaction(
            () => (this.form ? this.form.isDirty : false),
            edited => source.setOpenStepEdited(edited)
        );
        // Definitions that arrive after the drawer opened: rebuild the automation form with its settings.
        // A list that reloads is empty until it is ready again: a rebuild then would drop the settings.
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
        // The step types arrive and the AI editor turns out to be missing (or present): rebuild the form.
        const stopReadOnly = reaction(
            () => this.isReadOnly(),
            readOnly => {
                this.rebuildKeepingEdits();
                // The searches skipped while read-only run now (the member search follows its own key).
                if (!readOnly && this.kind === "review") {
                    this.referenceOptions.searchTeams("");
                    this.referenceOptions.searchUsers("");
                }
            }
        );
        // Editing a field marked with a step error clears that error (R276), for every field alike.
        const stopMarked = reaction(
            () => (this.form ? JSON.stringify(this.form.getData()) : ""),
            () => this.clearEditedMarks()
        );

        // The step is gone (deleted, workflow replaced): close and tell the editor.
        const stopStep = reaction(
            () => source.getStep(this.stepId) === null,
            gone => {
                if (gone) {
                    this.finish();
                }
            }
        );

        // The rule target picker lists the members of the step's teams (R307): ask when the drawer
        // opens and again whenever the team set changes.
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

    // The step's errors when it opens: they replace the marks; one whose field the form lacks shows at the top.
    private applyStepErrors(errors: StepFieldError[]): void {
        this.markedFields = [];
        this.markedRules = [];
        this.unplacedErrors = this.markErrors(errors);
        for (const error of this.unplacedErrors) {
            this.showTopError(error.message);
        }
    }

    /*
     * A rebuilt form keeps the marks still live and places the errors whose field the old form
     * lacked. The source's errors are not read again: a mark the admin cleared by editing stays
     * cleared. A mark whose field the new form lacks waits to be placed again.
     */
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

    // Marks the fields the errors name, beside the marks there are; returns the errors whose field the form lacks.
    private markErrors(errors: StepFieldError[]): StepFieldError[] {
        const form = this.form;
        let focused = false;
        const markedFields: MarkedField[] = [...this.markedFields];
        const markedRules: MarkedRule[] = [...this.markedRules];
        const unplaced: StepFieldError[] = [];

        for (const error of errors) {
            const path = getFormFieldPath(error.field);
            if (path === null || form === null) {
                this.showTopError(error.message);
                continue;
            }
            let ruleMark: MarkedRule | null = null;
            if (path === RULES_PATH) {
                ruleMark = this.findRuleMark(error);
                // A rule error whose rule is gone shows at the top (R303).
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

    // The rule an error names, as it is in the form now; null when it names none or the rule is gone.
    private findRuleMark(error: StepFieldError): MarkedRule | null {
        const ruleId = error.ruleId;
        if (ruleId === null) {
            return null;
        }
        const rule = this.getFormRules().find(item => item.id === ruleId);
        if (rule === undefined) {
            return null;
        }
        // A card-level error (the rule itself) shows on the target field and the card's border.
        const ruleField = getRuleErrorField(error.field) ?? "target";
        return {
            ruleId,
            ruleField,
            message: error.message,
            field: error.field,
            value: getRuleFieldJson(rule, ruleField)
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
            // A validation that already replaced the server message stays.
            const field = form.field(marked.path);
            if (field.vm.validation.message === marked.message) {
                field.resetValidation();
            }
        }
        if (remaining.length !== this.markedFields.length) {
            this.markedFields = remaining;
        }
    }

    // A rule error ends when its field was edited or its rule was removed (R303).
    private clearEditedRuleMarks(): void {
        if (this.markedRules.length === 0) {
            return;
        }
        const rules = this.getFormRules();
        const remaining: MarkedRule[] = [];
        for (const marked of this.markedRules) {
            const rule = rules.find(item => item.id === marked.ruleId);
            if (rule !== undefined && getRuleFieldJson(rule, marked.ruleField) === marked.value) {
                remaining.push(marked);
            }
        }
        if (remaining.length !== this.markedRules.length) {
            this.markedRules = remaining;
        }
    }

    // The summary mark of the rule list stays while any rule error remains.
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

    // The tab that holds an error still marked: the fields first, then the rules (R302).
    private getErrorTab(): StepErrorTab | null {
        const errors: StepFieldError[] = [];
        for (const marked of this.markedFields) {
            errors.push({ field: marked.field, message: marked.message, ruleId: null });
        }
        for (const marked of this.markedRules) {
            errors.push({ field: marked.field, message: marked.message, ruleId: marked.ruleId });
        }
        const tab = getStepErrorTab(errors);
        // A read-only step has no Assignment tab to show.
        if (tab === "assignment" && this.isReadOnly()) {
            return null;
        }
        return tab;
    }

    // Errors and warnings of the rules as the form has them now (R299); none for a read-only step.
    private getLiveIssues(): RuleIssue[] {
        const source = this.source;
        if (source === null || this.kind !== "review" || this.isReadOnly()) {
            return [];
        }
        const rules = this.getFormRules();
        const stepTeamIds = this.getSelectedTeamIds();
        const references = this.referenceOptions.vm.references;
        return getRuleIssues(rules, { stepTeamIds, references });
    }

    // The live rule lines (by rule position, errors first), then the source's lines minus its rule lines (they carry a `ruleId` and are rebuilt live).
    private getWarnings(
        issues: RuleIssue[],
        errors: RuleErrorVm[],
        notice: string | null
    ): StepWarningLine[] {
        const source = this.source;
        if (source === null || this.step === null || notice !== null) {
            return [];
        }
        const sourceLines = source.getStepWarnings(this.stepId);
        const base = sourceLines.filter(line => line.ruleId === undefined);
        const ruleIds = this.getFormRules().map(rule => rule.id);
        const ruleLines = getRuleLines({ ruleIds, issues, errors });
        return [...ruleLines, ...base];
    }

    // The rules of the People form as edited; empty for any other form.
    private getFormRules(): RuleValue[] {
        if (this.form === null || this.kind !== "review") {
            return [];
        }
        const assignment = this.form.getData().assignment;
        if (!isRecord(assignment) || !Array.isArray(assignment.rules)) {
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

    // What the Test routing signature and the composer read: the People form as it is now.
    private getTestRoutingInput(values: PeopleFormValues): TestRoutingInput | null {
        if (this.kind !== "review") {
            return null;
        }
        const assignment = values.assignment ?? createDefaultAssignment();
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
        const currentSignature = getTestRoutingSignature(input);
        return buildTestRoutingVm({ state: this.testRouting, currentSignature });
    }

    // The team set and whether the step can be edited: a flip to editable asks again.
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

    // The read-only state changed: rebuild the form and keep what was typed, its dirty state and the live marks.
    private rebuildKeepingEdits(): void {
        const source = this.source;
        if (source === null) {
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
            const config = readAutomationConfig(step.config);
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
            values = getPeopleFormData(step);
            const definition = buildPeopleStepForm({ readOnly });
            form = this.formModelFactory.create(definition);
        }
        if (this.kind === "ai") {
            values = getAiFormData(step);
            const definition = buildAiStepForm({ readOnly });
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
        // Typed settings whose definition is missing for now are held until a rebuild finds it again.
        this.heldSettings = definition === null ? typedSettings : null;
        const readOnly = this.isReadOnly();
        const formDefinition = buildAutomationStepForm({ definition, readOnly });
        const form = this.formModelFactory.create(formDefinition);
        const values: AutomationFormValues = getAutomationFormData(step, definition);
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
            hasTeamSetting(definition.settingsSchema) &&
            this.source !== null
        ) {
            this.referenceOptions.searchTeams("");
        }
        if (
            definition !== null &&
            hasUserSetting(definition.settingsSchema) &&
            this.source !== null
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
        if (id === null || this.source === null) {
            return null;
        }
        const definitions = this.options.vm.automations.items;
        return definitions.find(definition => definition.id === id) ?? null;
    }

    private getPatch(step: EditorStep, form: FormModel.Interface): EditorStepPatch {
        if (this.kind === "automation") {
            const values = form.getData() as AutomationFormValues;
            const definition = this.findDefinition(values.automationId);
            return getAutomationStepPatch(step, values, definition);
        }
        if (this.kind === "ai") {
            const values = form.getData() as AiFormValues;
            return getAiStepPatch(step, values);
        }
        const values = form.getData() as PeopleFormValues;
        return getPeopleStepPatch(step, values);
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

    // The raw text of a form field, "" included (the title shows `Untitled step` when cleared).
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

    // The team ids held by `ui: "team"` settings of the open automation form.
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

    // The `assignment.strategy` value as the form holds it; null for another form or an unknown stored strategy (R314).
    private getStrategy(): string | null {
        if (this.form === null || this.kind !== "review") {
            return null;
        }
        const assignment = this.form.getData().assignment;
        if (!isRecord(assignment)) {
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
        return buildSwitchConfirmation({ nextName, currentName });
    }

    private requestAutomation(id: string): void {
        if (this.isReadOnly() || id === this.getFieldString("automationId")) {
            return;
        }
        const hadSettings = isNonEmptySettings(this.storedSettings);
        const changed = this.getSettingsJson() !== this.settingsBaseline;
        if (hadSettings || changed) {
            this.setPendingAutomation(id);
            return;
        }
        this.switchAutomation(id);
    }

    // Another automation: a new form without the settings marks and errors of the one it replaces.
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

    private searchAiModels(query: string): void {
        this.aiQuery = query;
    }
}

export const StepDrawerPresenter = Abstraction.createImplementation({
    implementation: StepDrawerPresenterImpl,
    dependencies: [FormModelFactory, EditorOptionsPresenter, ReferenceOptionsPresenter]
});
