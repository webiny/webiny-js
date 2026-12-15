import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";
import type { IReferenceOptionsViewModel } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { ReferenceOptionsContext } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { ReferenceOptionsPresenter } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { FolderOptionsState } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { ReferencesStatus } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { UserOptionsState } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { WorkflowTeamOptions } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { createTeamOptions } from "./createTeamOptions.js";

export const createUserOptions = (overrides: Partial<UserOptionsState> = {}): UserOptionsState => {
    return { items: [], selected: [], loading: false, failed: false, ...overrides };
};

export const createFolderOptions = (
    overrides: Partial<FolderOptionsState> = {}
): FolderOptionsState => {
    return { items: [], loading: false, failed: false, ...overrides };
};

export const createReferenceOptionsVm = (
    overrides: Partial<IReferenceOptionsViewModel> = {}
): IReferenceOptionsViewModel => {
    return {
        teams: createTeamOptions(),
        users: createUserOptions(),
        folders: createFolderOptions(),
        folderType: "cms:article",
        references: RuleReferences.empty(),
        referencesStatus: { loading: false, failed: false },
        failed: false,
        ...overrides
    };
};

// The lookups with a settable `vm` and mocked commands, for the step drawer's tests.
export class FakeReferenceOptionsPresenter implements ReferenceOptionsPresenter.Interface {
    vm: IReferenceOptionsViewModel = createReferenceOptionsVm();
    members: UserOptionsState = createUserOptions();
    reset: Mock<(context: ReferenceOptionsContext) => void> = vi.fn();
    searchTeams: Mock<(search: string) => void> = vi.fn();
    retryTeams: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    searchUsers: Mock<(search: string) => void> = vi.fn();
    retryUsers: Mock<() => void> = vi.fn();
    searchTargetMembers: Mock<(stepTeamIds: string[], search: string) => void> = vi.fn();
    retryTargetMembers: Mock<(stepTeamIds: string[]) => void> = vi.fn();
    retryReferences: Mock<() => void> = vi.fn();
    loadFoldersForPeopleSteps: Mock<() => void> = vi.fn();
    resolveOpenWorkflow: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    resolveReferences: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    pruneToDraft: Mock<() => void> = vi.fn();
    retryLookups: Mock<() => Promise<void>> = vi.fn().mockResolvedValue(undefined);
    resolveInspectionNames: Mock<(inspection: RoutingInspection) => Promise<InspectionNames>> = vi
        .fn()
        .mockResolvedValue({ users: new Map(), teams: new Map() });
    dispose: Mock<() => void> = vi.fn();

    constructor() {
        makeAutoObservable(this, {
            vm: observableRef,
            members: observableRef,
            reset: false,
            searchTeams: false,
            retryTeams: false,
            searchUsers: false,
            retryUsers: false,
            searchTargetMembers: false,
            retryTargetMembers: false,
            retryReferences: false,
            loadFoldersForPeopleSteps: false,
            resolveOpenWorkflow: false,
            resolveReferences: false,
            pruneToDraft: false,
            retryLookups: false,
            resolveInspectionNames: false,
            dispose: false
        });
    }

    getTargetMembers(): UserOptionsState {
        return this.members;
    }

    setVm(vm: IReferenceOptionsViewModel): void {
        this.vm = vm;
    }

    setTeams(teams: WorkflowTeamOptions): void {
        this.vm = { ...this.vm, teams };
    }

    setReferences(references: RuleReferences): void {
        this.vm = { ...this.vm, references };
    }

    setReferencesStatus(referencesStatus: ReferencesStatus): void {
        this.vm = { ...this.vm, referencesStatus };
    }

    setUsers(users: UserOptionsState): void {
        this.vm = { ...this.vm, users };
    }

    setFolders(folders: FolderOptionsState): void {
        this.vm = { ...this.vm, folders };
    }

    setFolderType(folderType: string): void {
        this.vm = { ...this.vm, folderType };
    }

    setMembers(members: UserOptionsState): void {
        this.members = members;
    }
}
