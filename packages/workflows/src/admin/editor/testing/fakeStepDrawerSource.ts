import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { vi } from "vitest";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import type { Mock } from "vitest";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import { createEmptyRuleReferences } from "~/admin/editor/model/rules/createEmptyRuleReferences.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { DrawerInspectParams } from "~/admin/editor/presentation/editor/abstractions.js";
import type { FolderOptionsState } from "~/admin/editor/presentation/editor/abstractions.js";
import type { UserOptionsState } from "~/admin/editor/presentation/editor/abstractions.js";
import type { ReferencesStatus } from "~/admin/editor/presentation/editor/abstractions.js";
import type { WorkflowEditorOptions } from "~/admin/editor/presentation/editor/abstractions.js";
import type { WorkflowTeamOptions } from "~/admin/editor/presentation/editor/abstractions.js";
import type { StepDrawerSource } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { createEditorOptions } from "./createEditorOptions.js";
import { createTeamOptions } from "./createTeamOptions.js";

/*
 * The accessors of the editor presenter the drawer reads, over plain MobX state, so the drawer's
 * reactions fire when a list or the read-only state changes. The commands are mocks.
 */
export class FakeStepDrawerSource implements StepDrawerSource {
    steps: EditorStep[];
    options: WorkflowEditorOptions = createEditorOptions();
    teams: WorkflowTeamOptions = createTeamOptions();
    readOnly = false;
    saving = false;
    errors: StepFieldError[] = [];
    namespace: string | null = "cms.article";
    references: RuleReferences = createEmptyRuleReferences();
    warnings: StepWarningLine[] = [];
    referencesStatus: ReferencesStatus = { loading: false, failed: false };
    retryReferences: Mock<() => void> = vi.fn();
    users: UserOptionsState = { items: [], selected: [], loading: false, failed: false };
    members: UserOptionsState = { items: [], selected: [], loading: false, failed: false };
    folders: FolderOptionsState = { items: [], loading: false, failed: false };
    modelId: string | null = "article";
    folderType = "cms:article";
    searchUsers: Mock<(search: string) => void> = vi.fn();
    retryUsers: Mock<() => void> = vi.fn();
    searchTargetMembers: Mock<(stepTeamIds: string[], search: string) => void> = vi.fn();
    retryTargetMembers: Mock<(stepTeamIds: string[]) => void> = vi.fn();
    inspectRouting: Mock<(params: DrawerInspectParams) => InspectRoutingUseCase.Return> = vi.fn();
    resolveInspectionNames: Mock<(inspection: RoutingInspection) => Promise<InspectionNames>> = vi
        .fn()
        .mockResolvedValue({ users: new Map(), teams: new Map() });
    updateStep: Mock<(stepId: string, patch: EditorStepPatch) => void> = vi.fn();
    closeStep: Mock<() => void> = vi.fn();
    setOpenStepEdited: Mock<(edited: boolean) => void> = vi.fn();
    searchTeams: Mock<(search: string) => void> = vi.fn();
    retryTeams: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    retryOptions: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);

    constructor(steps: EditorStep[]) {
        this.steps = steps;
        makeAutoObservable(this, {
            steps: observableRef,
            options: observableRef,
            teams: observableRef,
            errors: observableRef,
            references: observableRef,
            warnings: observableRef,
            referencesStatus: observableRef,
            retryReferences: false,
            users: observableRef,
            members: observableRef,
            folders: observableRef,
            searchUsers: false,
            retryUsers: false,
            searchTargetMembers: false,
            retryTargetMembers: false,
            inspectRouting: false,
            resolveInspectionNames: false,
            updateStep: false,
            closeStep: false,
            setOpenStepEdited: false,
            searchTeams: false,
            retryTeams: false,
            retryOptions: false
        });
    }

    getStep(stepId: string): EditorStep | null {
        return this.steps.find(step => step.id === stepId) ?? null;
    }

    getStepFieldErrors(): StepFieldError[] {
        return this.errors;
    }

    isStepReadOnly(): boolean {
        return this.readOnly;
    }

    isSaving(): boolean {
        return this.saving;
    }

    setSaving(saving: boolean): void {
        this.saving = saving;
    }

    getOptions(): WorkflowEditorOptions {
        return this.options;
    }

    getTeamOptions(): WorkflowTeamOptions {
        return this.teams;
    }

    getNamespace(): string | null {
        return this.namespace;
    }

    getReferences(): RuleReferences {
        return this.references;
    }

    getStepWarnings(): StepWarningLine[] {
        return this.warnings;
    }

    setWarnings(warnings: StepWarningLine[]): void {
        this.warnings = warnings;
    }

    getReferencesStatus(): ReferencesStatus {
        return this.referencesStatus;
    }

    setReferences(references: RuleReferences): void {
        this.references = references;
    }

    getUserOptions(): UserOptionsState {
        return this.users;
    }

    getTargetMemberOptions(): UserOptionsState {
        return this.members;
    }

    getFolderOptions(): FolderOptionsState {
        return this.folders;
    }

    getFolderType(): string {
        return this.folderType;
    }

    getModelId(): string | null {
        return this.modelId;
    }

    setUsers(users: UserOptionsState): void {
        this.users = users;
    }

    setMembers(members: UserOptionsState): void {
        this.members = members;
    }

    setFolders(folders: FolderOptionsState): void {
        this.folders = folders;
    }

    setReferencesStatus(status: ReferencesStatus): void {
        this.referencesStatus = status;
    }

    setSteps(steps: EditorStep[]): void {
        this.steps = steps;
    }

    setOptions(options: WorkflowEditorOptions): void {
        this.options = options;
    }

    setTeams(teams: WorkflowTeamOptions): void {
        this.teams = teams;
    }

    setReadOnly(readOnly: boolean): void {
        this.readOnly = readOnly;
    }
}
