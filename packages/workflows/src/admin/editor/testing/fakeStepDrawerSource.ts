import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { Container } from "@webiny/di";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";
import type { EditorStep } from "~/admin/editor/domain/types.js";
import type { EditorStepPatch } from "~/admin/editor/model/EditorStepPatch.js";
import type { StepWarningLine } from "~/admin/editor/model/StepWarningLine.js";
import type { StepFieldError } from "~/admin/editor/model/StepFieldError.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { DrawerInspectParams } from "~/admin/editor/presentation/editor/abstractions.js";
import { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import type { IEditorOptionsViewModel } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { FolderOptionsState } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { ReferencesStatus } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { UserOptionsState } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { WorkflowTeamOptions } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { StepDrawerSource } from "~/admin/editor/presentation/stepDrawer/abstractions.js";
import { FakeEditorOptionsPresenter } from "./fakeEditorOptionsPresenter.js";
import { FakeReferenceOptionsPresenter } from "./fakeReferenceOptionsPresenter.js";

/*
 * The draft operations of the editor presenter the drawer reads, over plain MobX state, so the
 * drawer's reactions fire when the read-only state changes. The commands are mocks. The option lists
 * and the lookups sit on fake presenters (`editorOptions`, `referenceOptions`) that the drawer reads
 * through DI; the setters and mocks of this class reach them, and `registerIn` puts them in a container.
 */
export class FakeStepDrawerSource implements StepDrawerSource {
    steps: EditorStep[];
    readOnly = false;
    saving = false;
    errors: StepFieldError[] = [];
    namespace: string | null = "cms.article";
    warnings: StepWarningLine[] = [];
    modelId: string | null = "article";
    readonly editorOptions = new FakeEditorOptionsPresenter();
    readonly referenceOptions = new FakeReferenceOptionsPresenter();
    inspectRouting: Mock<(params: DrawerInspectParams) => InspectRoutingUseCase.Return> = vi.fn();
    resolveInspectionNames: Mock<(inspection: RoutingInspection) => Promise<InspectionNames>> = vi
        .fn()
        .mockResolvedValue({ users: new Map(), teams: new Map() });
    updateStep: Mock<(stepId: string, patch: EditorStepPatch) => void> = vi.fn();
    closeStep: Mock<() => void> = vi.fn();
    setOpenStepEdited: Mock<(edited: boolean) => void> = vi.fn();
    retryOptions: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);

    constructor(steps: EditorStep[]) {
        this.steps = steps;
        makeAutoObservable(this, {
            steps: observableRef,
            errors: observableRef,
            warnings: observableRef,
            editorOptions: false,
            referenceOptions: false,
            inspectRouting: false,
            resolveInspectionNames: false,
            updateStep: false,
            closeStep: false,
            setOpenStepEdited: false,
            retryOptions: false
        });
    }

    get options(): IEditorOptionsViewModel {
        return this.editorOptions.vm;
    }

    set options(options: IEditorOptionsViewModel) {
        this.editorOptions.setVm(options);
    }

    get teams(): WorkflowTeamOptions {
        return this.referenceOptions.vm.teams;
    }

    set teams(teams: WorkflowTeamOptions) {
        this.setTeams(teams);
    }

    get references(): RuleReferences {
        return this.referenceOptions.vm.references;
    }

    set references(references: RuleReferences) {
        this.setReferences(references);
    }

    get referencesStatus(): ReferencesStatus {
        return this.referenceOptions.vm.referencesStatus;
    }

    set referencesStatus(status: ReferencesStatus) {
        this.setReferencesStatus(status);
    }

    get users(): UserOptionsState {
        return this.referenceOptions.vm.users;
    }

    set users(users: UserOptionsState) {
        this.setUsers(users);
    }

    get members(): UserOptionsState {
        return this.referenceOptions.members;
    }

    set members(members: UserOptionsState) {
        this.setMembers(members);
    }

    get folders(): FolderOptionsState {
        return this.referenceOptions.vm.folders;
    }

    set folders(folders: FolderOptionsState) {
        this.setFolders(folders);
    }

    get searchTeams() {
        return this.referenceOptions.searchTeams;
    }

    get retryTeams() {
        return this.referenceOptions.retryTeams;
    }

    get searchUsers() {
        return this.referenceOptions.searchUsers;
    }

    get retryUsers() {
        return this.referenceOptions.retryUsers;
    }

    get searchTargetMembers() {
        return this.referenceOptions.searchTargetMembers;
    }

    get retryTargetMembers() {
        return this.referenceOptions.retryTargetMembers;
    }

    get retryReferences() {
        return this.referenceOptions.retryReferences;
    }

    set folderType(folderType: string) {
        this.referenceOptions.setVm({ ...this.referenceOptions.vm, folderType });
    }

    registerIn(container: Container): void {
        container.registerInstance(EditorOptionsPresenter, this.editorOptions);
        container.registerInstance(ReferenceOptionsPresenter, this.referenceOptions);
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

    getNamespace(): string | null {
        return this.namespace;
    }

    getStepWarnings(): StepWarningLine[] {
        return this.warnings;
    }

    setWarnings(warnings: StepWarningLine[]): void {
        this.warnings = warnings;
    }

    getModelId(): string | null {
        return this.modelId;
    }

    setSteps(steps: EditorStep[]): void {
        this.steps = steps;
    }

    setReadOnly(readOnly: boolean): void {
        this.readOnly = readOnly;
    }

    setOptions(options: IEditorOptionsViewModel): void {
        this.editorOptions.setVm(options);
    }

    setTeams(teams: WorkflowTeamOptions): void {
        this.referenceOptions.setVm({ ...this.referenceOptions.vm, teams });
    }

    setReferences(references: RuleReferences): void {
        this.referenceOptions.setVm({ ...this.referenceOptions.vm, references });
    }

    setReferencesStatus(referencesStatus: ReferencesStatus): void {
        this.referenceOptions.setVm({ ...this.referenceOptions.vm, referencesStatus });
    }

    setUsers(users: UserOptionsState): void {
        this.referenceOptions.setVm({ ...this.referenceOptions.vm, users });
    }

    setMembers(members: UserOptionsState): void {
        this.referenceOptions.members = members;
    }

    setFolders(folders: FolderOptionsState): void {
        this.referenceOptions.setVm({ ...this.referenceOptions.vm, folders });
    }
}
