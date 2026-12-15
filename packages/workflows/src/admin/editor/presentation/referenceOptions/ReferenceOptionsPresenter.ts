import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { Result } from "@webiny/feature/admin";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { WorkflowTeamSummary } from "~/admin/editor/domain/types.js";
import type { WorkflowUserSummary } from "~/admin/editor/domain/types.js";
import type { InspectionNames } from "~/admin/editor/model/testRouting/TestRoutingContext.js";
import { RuleReferenceIds } from "~/admin/editor/model/rules/RuleReferenceIds.js";
import { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { ResolveRuleReferencesParams } from "~/admin/editor/model/rules/RuleReferences.js";
import { FolderExistsUseCase } from "~/admin/editor/useCases/folderExists/abstractions.js";
import { ListAppFoldersUseCase } from "~/admin/editor/useCases/listAppFolders/abstractions.js";
import { ListWorkflowTeamsUseCase } from "~/admin/config/useCases/listWorkflowTeams/abstractions.js";
import { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { buildInspectionNames } from "~/admin/editor/presentation/editor/buildInspectionNames.js";
import { chunkIds } from "~/admin/editor/presentation/editor/chunkIds.js";
import { collectInspectionLookupIds } from "~/admin/editor/presentation/editor/collectInspectionLookupIds.js";
import { SEARCH_DEBOUNCE_MS } from "~/admin/editor/presentation/editor/constants.js";
import { TEAM_IDS_LIMIT } from "~/admin/editor/presentation/editor/constants.js";
import { TEAM_SEARCH_LIMIT } from "~/admin/editor/presentation/editor/constants.js";
import { USER_IDS_LIMIT } from "~/admin/editor/presentation/editor/constants.js";
import { USER_SEARCH_LIMIT } from "~/admin/editor/presentation/editor/constants.js";
import { EditorOptionsPresenter } from "~/admin/editor/presentation/editorOptions/abstractions.js";
import { toTeamPickerOption } from "~/admin/editor/presentation/stepForm/toTeamPickerOption.js";
import { ReferenceOptionsPresenter as Abstraction } from "./abstractions.js";
import type { IReferenceOptionsViewModel } from "./abstractions.js";
import type { ReferenceOptionsContext } from "./abstractions.js";
import type { UserOptionsState } from "./abstractions.js";

interface SettledValues<T> {
    values: T[];
    // At least one request failed.
    failed: boolean;
}

class ReferenceOptionsPresenterImpl implements Abstraction.Interface {
    private context: ReferenceOptionsContext | null = null;
    // Every team seen by id; the names of the open workflow's People steps are resolved into it.
    private teamsKnown: WorkflowTeamSummary[] = [];
    // The name lookup of the open workflow failed.
    private teamsFailed = false;
    // The last team search's results, and whether a search is running or failed.
    private teamResults: WorkflowTeamSummary[] = [];
    private teamsLoading = false;
    private teamSearchFailed = false;
    private lastTeamSearch = "";
    private teamsToken = 0;
    private teamSearchTimer: ReturnType<typeof setTimeout> | null = null;
    // The users, rule teams and folders the rules reference, by id (R298).
    private references: RuleReferences = RuleReferences.empty();
    private referencesFailed = false;
    private referencesLoading = false;
    private referencesToken = 0;
    // The app's folder list of the open model, loaded once; `folderLoad` is the in-flight or settled load.
    private folders: AppFolder[] = [];
    private foldersLoading = false;
    private foldersFailed = false;
    private foldersToken = 0;
    private folderLoad: Promise<AppFolder[] | null> | null = null;
    // The user search of the requester pickers, and the member search of the rule target picker.
    private userResults: WorkflowUserSummary[] = [];
    private usersLoading = false;
    private usersFailed = false;
    private lastUserSearch = "";
    private usersToken = 0;
    private userSearchTimer: ReturnType<typeof setTimeout> | null = null;
    private memberResults: WorkflowUserSummary[] = [];
    // The team set the member results belong to (`getMemberKey`).
    private memberKey = "";
    private membersLoading = false;
    private membersFailed = false;
    private lastMemberSearch = "";
    private membersToken = 0;
    private memberSearchTimer: ReturnType<typeof setTimeout> | null = null;
    // Every dispose and open starts a new generation and an older response is ignored.
    private resolveToken = 0;

    constructor(
        private listWorkflowTeamsUseCase: ListWorkflowTeamsUseCase.Interface,
        private listWorkflowUsersUseCase: ListWorkflowUsersUseCase.Interface,
        private listAppFoldersUseCase: ListAppFoldersUseCase.Interface,
        private folderExistsUseCase: FolderExistsUseCase.Interface,
        private options: EditorOptionsPresenter.Interface
    ) {
        makeAutoObservable<
            ReferenceOptionsPresenterImpl,
            | "listWorkflowTeamsUseCase"
            | "listWorkflowUsersUseCase"
            | "listAppFoldersUseCase"
            | "folderExistsUseCase"
            | "options"
            | "context"
            | "teamsKnown"
            | "teamResults"
            | "lastTeamSearch"
            | "teamsToken"
            | "teamSearchTimer"
            | "references"
            | "referencesToken"
            | "folders"
            | "foldersToken"
            | "folderLoad"
            | "userResults"
            | "lastUserSearch"
            | "usersToken"
            | "userSearchTimer"
            | "memberResults"
            | "lastMemberSearch"
            | "membersToken"
            | "memberSearchTimer"
            | "resolveToken"
        >(this, {
            listWorkflowTeamsUseCase: false,
            listWorkflowUsersUseCase: false,
            listAppFoldersUseCase: false,
            folderExistsUseCase: false,
            options: false,
            context: observableRef,
            teamsKnown: observableRef,
            teamResults: observableRef,
            lastTeamSearch: false,
            teamsToken: false,
            teamSearchTimer: false,
            references: observableRef,
            referencesToken: false,
            folders: observableRef,
            foldersToken: false,
            folderLoad: false,
            userResults: observableRef,
            lastUserSearch: false,
            usersToken: false,
            userSearchTimer: false,
            memberResults: observableRef,
            lastMemberSearch: false,
            membersToken: false,
            memberSearchTimer: false,
            resolveToken: false
        });
    }

    get vm(): IReferenceOptionsViewModel {
        return {
            teams: {
                results: this.teamResults,
                options: this.teamResults.map(toTeamPickerOption),
                known: this.teamsKnown,
                loading: this.teamsLoading,
                failed: this.teamSearchFailed
            },
            users: {
                items: this.userResults,
                selected: this.getKnownUsers(),
                loading: this.usersLoading,
                failed: this.usersFailed
            },
            folders: {
                items: this.folders,
                loading: this.foldersLoading,
                failed: this.foldersFailed
            },
            folderType: this.getFolderType(),
            references: this.references,
            referencesStatus: { loading: this.referencesLoading, failed: this.referencesFailed },
            failed:
                this.teamsFailed ||
                this.teamSearchFailed ||
                this.referencesFailed ||
                this.foldersFailed
        };
    }

    getTargetMembers(stepTeamIds: string[]): UserOptionsState {
        const current = this.memberKey === ReferenceOptionsPresenterImpl.getMemberKey(stepTeamIds);
        return {
            items: current ? this.memberResults : [],
            selected: this.getKnownUsers(),
            loading: current && this.membersLoading,
            failed: current && this.membersFailed
        };
    }

    reset(context: ReferenceOptionsContext): void {
        this.resolveToken += 1;
        this.referencesToken += 1;
        this.foldersToken += 1;
        this.context = context;
        this.references = RuleReferences.empty();
        this.referencesFailed = false;
        this.referencesLoading = false;
        this.folders = [];
        this.foldersLoading = false;
        this.foldersFailed = false;
        this.folderLoad = null;
        this.teamsFailed = false;
    }

    searchTeams(search: string): void {
        this.cancelTeamSearchTimer();
        this.lastTeamSearch = search;
        if (search === "") {
            void this.runTeamSearch(search);
            return;
        }
        this.teamSearchTimer = setTimeout(() => {
            this.teamSearchTimer = null;
            void this.runTeamSearch(search);
        }, SEARCH_DEBOUNCE_MS);
    }

    async retryTeams(): Promise<void> {
        await this.runTeamSearch(this.lastTeamSearch);
    }

    searchUsers(search: string): void {
        this.cancelUserSearchTimer();
        this.lastUserSearch = search;
        if (search === "") {
            void this.runUserSearch(search);
            return;
        }
        this.userSearchTimer = setTimeout(() => {
            this.userSearchTimer = null;
            void this.runUserSearch(search);
        }, SEARCH_DEBOUNCE_MS);
    }

    retryUsers(): void {
        void this.runUserSearch(this.lastUserSearch);
    }

    searchTargetMembers(stepTeamIds: string[], search: string): void {
        this.cancelMemberSearchTimer();
        this.lastMemberSearch = search;
        if (search === "") {
            void this.runMemberSearch(stepTeamIds, search);
            return;
        }
        this.memberSearchTimer = setTimeout(() => {
            this.memberSearchTimer = null;
            void this.runMemberSearch(stepTeamIds, search);
        }, SEARCH_DEBOUNCE_MS);
    }

    retryTargetMembers(stepTeamIds: string[]): void {
        void this.runMemberSearch(stepTeamIds, this.lastMemberSearch);
    }

    retryReferences(): void {
        void this.reloadReferences();
    }

    // Loads the folder list for a workflow that has a People step; the load is shared and cached.
    loadFoldersForPeopleSteps(): void {
        const context = this.context;
        if (context === null) {
            return;
        }
        if (context.draft.steps.some(step => step.type === REVIEW_STEP_TYPE)) {
            void this.loadFolders();
        }
    }

    async resolveOpenWorkflow(): Promise<void> {
        this.loadFoldersForPeopleSteps();
        await this.resolveTeams();
        await this.resolveReferences();
    }

    async resolveReferences(): Promise<void> {
        const context = this.context;
        if (context === null) {
            return;
        }
        this.references = this.references.withFoundTeams(this.teamsKnown);
        const wanted = this.collectWantedIds(context);
        const missing = this.references.unresolvedIds(wanted);
        const nothing =
            missing.userIds.length === 0 &&
            missing.teamIds.length === 0 &&
            missing.folders.length === 0;
        if (nothing) {
            this.referencesFailed = false;
            this.referencesLoading = false;
            return;
        }

        this.referencesToken += 1;
        const token = this.referencesToken;
        this.referencesLoading = true;
        const userChunks = chunkIds(missing.userIds, USER_IDS_LIMIT);
        const userCalls = userChunks.map(ids => {
            return this.listWorkflowUsersUseCase.execute({
                search: null,
                ids,
                teamIds: null,
                limit: null
            });
        });
        const teamChunks = chunkIds(missing.teamIds, TEAM_IDS_LIMIT);
        const teamCalls = teamChunks.map(ids => {
            return this.listWorkflowTeamsUseCase.execute({ search: null, ids, limit: null });
        });
        const needsFolders = missing.folders.length > 0;
        // A failed list load is retried only by Try again, not by every run (it would loop on edits).
        let folderList = Promise.resolve<AppFolder[] | null>(this.folders);
        if (needsFolders && !this.foldersFailed) {
            folderList = this.loadFolders();
        }
        if (needsFolders && this.foldersFailed) {
            folderList = Promise.resolve(null);
        }

        const [userAnswers, teamAnswers, listed] = await Promise.all([
            Promise.all(userCalls),
            Promise.all(teamCalls),
            folderList
        ]);
        if (token !== this.referencesToken) {
            return;
        }

        const listedFolders = listed ?? [];
        const unlisted = missing.folders.filter(folder => {
            return !listedFolders.some(item => item.id === folder.id);
        });
        // Without the list nothing can be told apart, so no existence check is sent.
        let existenceAnswers: Result<boolean, unknown>[] = [];
        if (listed !== null) {
            const existenceCalls = unlisted.map(folder => {
                return this.folderExistsUseCase.execute({
                    app: context.app.appKind,
                    id: folder.id,
                    type: folder.type
                });
            });
            existenceAnswers = await Promise.all(existenceCalls);
        }
        if (token !== this.referencesToken) {
            return;
        }

        const folderExistence = new Map<string, boolean>();
        let existenceFailed = false;
        for (const [index, answer] of existenceAnswers.entries()) {
            if (answer.isOk()) {
                folderExistence.set(unlisted[index].id, answer.value);
            } else {
                existenceFailed = true;
            }
        }

        const users = ReferenceOptionsPresenterImpl.partition(userAnswers);
        const teams = ReferenceOptionsPresenterImpl.partition(teamAnswers);
        const foldersMissing = needsFolders && listed === null;
        const failed = users.failed || teams.failed || existenceFailed || foldersMissing;
        const foundUsers = users.values.flatMap(list => list.users);
        const missingUserIds = users.values.flatMap(list => list.missingIds);
        const foundTeams = teams.values.flatMap(list => list.teams);
        const missingTeamIds = teams.values.flatMap(list => list.missingIds);
        this.applyResolvedReferences(
            {
                previous: this.references,
                requested: missing,
                users: foundUsers,
                missingUserIds,
                teams: foundTeams,
                missingTeamIds,
                folders: listedFolders,
                folderExistence
            },
            failed
        );
    }

    pruneToDraft(): void {
        const context = this.context;
        if (context === null) {
            return;
        }
        const wanted = this.collectWantedIds(context);
        this.references = this.references.pruned(wanted);
        void this.resolveReferences();
    }

    async retryLookups(): Promise<void> {
        await this.resolveTeams();
        await this.reloadReferences();
        // The banner also covers a failed team search of the drawer's picker (R284).
        if (this.teamSearchFailed) {
            await this.retryTeams();
        }
    }

    async resolveInspectionNames(inspection: RoutingInspection): Promise<InspectionNames> {
        const ids = collectInspectionLookupIds(inspection, this.references);
        const userChunks = chunkIds(ids.userIds, USER_IDS_LIMIT);
        const userCalls = userChunks.map(chunk => {
            return this.listWorkflowUsersUseCase.execute({
                search: null,
                ids: chunk,
                teamIds: null,
                limit: null
            });
        });
        const teamChunks = chunkIds(ids.teamIds, TEAM_IDS_LIMIT);
        const teamCalls = teamChunks.map(chunk => {
            return this.listWorkflowTeamsUseCase.execute({
                search: null,
                ids: chunk,
                limit: null
            });
        });

        // A failed lookup leaves its ids unnamed; the test itself does not fail (R301).
        const [userAnswers, teamAnswers] = await Promise.all([
            Promise.all(userCalls),
            Promise.all(teamCalls)
        ]);
        const users = ReferenceOptionsPresenterImpl.partition(userAnswers);
        const teams = ReferenceOptionsPresenterImpl.partition(teamAnswers);
        const foundUsers = users.values.flatMap(list => list.users);
        const foundTeams = teams.values.flatMap(list => list.teams);

        return buildInspectionNames({
            references: this.references,
            users: foundUsers,
            teams: foundTeams
        });
    }

    dispose(): void {
        this.resolveToken += 1;
        this.teamsToken += 1;
        this.referencesToken += 1;
        this.usersToken += 1;
        this.membersToken += 1;
        this.foldersToken += 1;
        this.cancelUserSearchTimer();
        this.cancelMemberSearchTimer();
        this.cancelTeamSearchTimer();
        this.context = null;
        this.teamsKnown = [];
        this.teamsFailed = false;
        this.teamResults = [];
        this.teamsLoading = false;
        this.teamSearchFailed = false;
        this.lastTeamSearch = "";
        this.references = RuleReferences.empty();
        this.referencesFailed = false;
        this.referencesLoading = false;
        this.folders = [];
        this.foldersLoading = false;
        this.foldersFailed = false;
        this.folderLoad = null;
        this.userResults = [];
        this.usersLoading = false;
        this.usersFailed = false;
        this.lastUserSearch = "";
        this.memberResults = [];
        this.memberKey = "";
        this.membersLoading = false;
        this.membersFailed = false;
        this.lastMemberSearch = "";
    }

    private static mergeTeams(
        known: WorkflowTeamSummary[],
        incoming: WorkflowTeamSummary[]
    ): WorkflowTeamSummary[] {
        const merged = [...known];
        for (const team of incoming) {
            const index = merged.findIndex(item => item.id === team.id);
            if (index === -1) {
                merged.push(team);
            } else {
                merged[index] = team;
            }
        }
        return merged;
    }

    // One key per set of teams, whatever the order of the ids (the member options are kept per set).
    private static getMemberKey(stepTeamIds: string[]): string {
        const sorted = [...stepTeamIds].sort();
        return sorted.join(",");
    }

    // The values of the successful `Result`s and whether any request failed.
    private static partition<T>(results: Result<T, unknown>[]): SettledValues<T> {
        const values: T[] = [];
        let failed = false;
        for (const result of results) {
            if (result.isOk()) {
                values.push(result.value);
            } else {
                failed = true;
            }
        }
        return { values, failed };
    }

    private getFolderType(): string {
        const context = this.context;
        if (context === null) {
            return "";
        }
        return context.app.getFolderType(context.modelId);
    }

    private collectWantedIds(context: ReferenceOptionsContext): RuleReferenceIds {
        return RuleReferenceIds.collect(
            context.draft.steps,
            this.options.isReviewAvailable(),
            this.options.vm.automations.items
        );
    }

    private async resolveTeams(): Promise<void> {
        const context = this.context;
        if (context === null) {
            return;
        }
        // A People step of an unavailable review row is not resolved: teams are off (R290).
        let steps = context.draft.steps;
        if (!this.options.isReviewAvailable()) {
            steps = steps.filter(step => step.type !== REVIEW_STEP_TYPE);
        }
        const wanted = RuleReferenceIds.collectTeamIds(steps, this.options.vm.automations.items);
        const missing = wanted.filter(id => !this.teamsKnown.some(team => team.id === id));
        if (missing.length === 0) {
            return;
        }
        this.resolveToken += 1;
        const token = this.resolveToken;
        // The server refuses more than 200 ids (R268); the rest keep the Unknown item name.
        const ids = missing.slice(0, TEAM_IDS_LIMIT);
        const result = await this.listWorkflowTeamsUseCase.execute({
            search: null,
            ids,
            limit: null
        });
        if (token !== this.resolveToken) {
            return;
        }
        if (result.isFail()) {
            this.teamsFailed = true;
            return;
        }
        this.applyResolvedTeams(result.value.teams);
    }

    private applyResolvedTeams(teams: WorkflowTeamSummary[]): void {
        this.teamsFailed = false;
        this.teamsKnown = ReferenceOptionsPresenterImpl.mergeTeams(this.teamsKnown, teams);
        this.references = this.references.withFoundTeams(teams);
    }

    private cancelTeamSearchTimer(): void {
        if (this.teamSearchTimer !== null) {
            clearTimeout(this.teamSearchTimer);
            this.teamSearchTimer = null;
        }
    }

    // The folder list of the open model, loaded once; null when it is not available or failed.
    private loadFolders(): Promise<AppFolder[] | null> {
        const context = this.context;
        if (context === null || !this.options.isReviewAvailable()) {
            return Promise.resolve(null);
        }
        if (this.folderLoad === null) {
            this.folderLoad = this.fetchFolders(context);
        }
        return this.folderLoad;
    }

    private async fetchFolders(context: ReferenceOptionsContext): Promise<AppFolder[] | null> {
        const token = this.foldersToken;
        this.foldersLoading = true;
        this.foldersFailed = false;
        const result = await this.listAppFoldersUseCase.execute({
            app: context.app.appKind,
            modelId: context.modelId
        });
        if (token !== this.foldersToken) {
            return null;
        }
        if (result.isFail()) {
            this.applyFoldersFailure();
            return null;
        }
        this.applyFolders(result.value);
        return result.value;
    }

    private applyFolders(folders: AppFolder[]): void {
        this.folders = folders;
        this.foldersLoading = false;
        this.foldersFailed = false;
    }

    private applyFoldersFailure(): void {
        this.foldersLoading = false;
        this.foldersFailed = true;
        // The next attempt loads the list again.
        this.folderLoad = null;
    }

    private async reloadReferences(): Promise<void> {
        if (this.foldersFailed) {
            await this.loadFolders();
        }
        await this.resolveReferences();
    }

    // One action for both writes: this runs after awaits, outside the action of `resolveReferences`.
    private applyResolvedReferences(params: ResolveRuleReferencesParams, failed: boolean): void {
        this.references = RuleReferences.resolve(params);
        this.referencesFailed = failed;
        this.referencesLoading = false;
    }

    private cancelUserSearchTimer(): void {
        if (this.userSearchTimer !== null) {
            clearTimeout(this.userSearchTimer);
            this.userSearchTimer = null;
        }
    }

    private cancelMemberSearchTimer(): void {
        if (this.memberSearchTimer !== null) {
            clearTimeout(this.memberSearchTimer);
            this.memberSearchTimer = null;
        }
    }

    // Every found user the maps hold, as the pickers' `selected` list.
    private getKnownUsers(): WorkflowUserSummary[] {
        const users: WorkflowUserSummary[] = [];
        for (const label of this.references.users.values()) {
            if (label.state !== "found") {
                continue;
            }
            const teamIds = this.references.userTeamIds.get(label.id) ?? [];
            users.push({ id: label.id, displayName: label.label, teamIds, teams: [] });
        }
        return users;
    }

    private async runUserSearch(search: string): Promise<void> {
        this.usersToken += 1;
        const token = this.usersToken;
        this.usersLoading = true;
        this.usersFailed = false;
        const query = search === "" ? null : search;
        const result = await this.listWorkflowUsersUseCase.execute({
            search: query,
            ids: null,
            teamIds: null,
            limit: USER_SEARCH_LIMIT
        });
        if (token !== this.usersToken) {
            return;
        }
        if (result.isFail()) {
            this.applyUserSearchFailure();
            return;
        }
        this.applyUserResults(result.value.users);
    }

    private applyUserResults(users: WorkflowUserSummary[]): void {
        this.userResults = users;
        this.references = this.references.withFoundUsers(users);
        this.usersLoading = false;
    }

    private applyUserSearchFailure(): void {
        this.usersLoading = false;
        this.usersFailed = true;
    }

    private async runMemberSearch(stepTeamIds: string[], search: string): Promise<void> {
        this.membersToken += 1;
        const token = this.membersToken;
        this.memberKey = ReferenceOptionsPresenterImpl.getMemberKey(stepTeamIds);
        this.membersFailed = false;
        // No teams (or teams off, R290): nobody can be a member, so nothing is asked.
        if (stepTeamIds.length === 0 || !this.options.isReviewAvailable()) {
            this.applyMemberResults([]);
            return;
        }
        this.membersLoading = true;
        const query = search === "" ? null : search;
        const result = await this.listWorkflowUsersUseCase.execute({
            search: query,
            ids: null,
            teamIds: stepTeamIds,
            limit: USER_SEARCH_LIMIT
        });
        if (token !== this.membersToken) {
            return;
        }
        if (result.isFail()) {
            this.applyMemberSearchFailure();
            return;
        }
        this.applyMemberResults(result.value.users);
    }

    private applyMemberResults(users: WorkflowUserSummary[]): void {
        this.memberResults = users;
        this.references = this.references.withFoundUsers(users);
        this.membersLoading = false;
    }

    private applyMemberSearchFailure(): void {
        this.membersLoading = false;
        this.membersFailed = true;
    }

    private async runTeamSearch(search: string): Promise<void> {
        this.teamsToken += 1;
        const token = this.teamsToken;
        this.teamsLoading = true;
        this.teamSearchFailed = false;
        const query = search === "" ? null : search;
        const result = await this.listWorkflowTeamsUseCase.execute({
            search: query,
            ids: null,
            limit: TEAM_SEARCH_LIMIT
        });
        if (token !== this.teamsToken) {
            return;
        }
        if (result.isFail()) {
            this.applyTeamSearchFailure();
            return;
        }
        this.applyTeamResults(result.value.teams);
    }

    private applyTeamResults(teams: WorkflowTeamSummary[]): void {
        this.teamResults = teams;
        this.teamsKnown = ReferenceOptionsPresenterImpl.mergeTeams(this.teamsKnown, teams);
        this.references = this.references.withFoundTeams(teams);
        this.teamsLoading = false;
    }

    private applyTeamSearchFailure(): void {
        this.teamsLoading = false;
        this.teamSearchFailed = true;
    }
}

export const ReferenceOptionsPresenter = Abstraction.createImplementation({
    implementation: ReferenceOptionsPresenterImpl,
    dependencies: [
        ListWorkflowTeamsUseCase,
        ListWorkflowUsersUseCase,
        ListAppFoldersUseCase,
        FolderExistsUseCase,
        EditorOptionsPresenter
    ]
});
