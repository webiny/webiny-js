import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";
import type { ExclusionTab } from "~/admin/settings/model/list/ExclusionTab.js";
import type { ExclusionsEmptyVm } from "~/admin/settings/model/list/ExclusionsEmptyVm.js";
import { filterExclusions } from "~/admin/settings/model/list/filterExclusions.js";
import { getExclusionsEmptyState } from "~/admin/settings/model/list/getExclusionsEmptyState.js";
import { searchExclusionsByName } from "~/admin/settings/model/list/searchExclusionsByName.js";
import { sortExclusions } from "~/admin/settings/model/list/sortExclusions.js";
import { GetWorkflowSettingsUseCase } from "~/admin/settings/useCases/getWorkflowSettings/abstractions.js";
import { ExclusionsPagePresenter as Abstraction } from "./abstractions.js";
import type { ExclusionDialogRequest } from "./abstractions.js";
import type { ExclusionRowVm } from "./abstractions.js";
import type { ExclusionTabVm } from "./abstractions.js";
import type { ExclusionsPageInitParams } from "./abstractions.js";
import type { ExclusionsPageStatus } from "./abstractions.js";
import type { ExclusionsSortDirection } from "./abstractions.js";
import type { ApplySavedParams } from "./ExclusionsSource.js";
import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import { buildExclusionRowVm } from "./buildExclusionRowVm.js";
import { collectNameLookupIds } from "~/admin/settings/presentation/userNames/collectNameLookupIds.js";
import { applyNameAnswers } from "~/admin/settings/presentation/userNames/applyNameAnswers.js";
import { isNotAuthorized } from "~/admin/settings/presentation/userNames/isNotAuthorized.js";
import { lookupUserNames } from "~/admin/settings/presentation/userNames/lookupUserNames.js";
import type { UserNamesAnswer } from "~/admin/settings/presentation/userNames/lookupUserNames.js";
import { toUnknownName } from "~/admin/settings/presentation/userNames/toUnknownName.js";

const TABS: ExclusionTabVm[] = [
    { id: "active", label: "Active" },
    { id: "expired", label: "Expired" },
    { id: "all", label: "All" }
];

/*
 * The Reviewer exclusions page (R318, R322, R329): loads the whole list once the viewer may manage
 * it, keeps it as the last-loaded list, and builds the rows, tabs, search and empty states. The
 * dialogs read and write through it as their `ExclusionsSource`.
 */
class ExclusionsPagePresenterImpl implements Abstraction.Interface {
    private canManage = false;
    private timeZone = "UTC";
    private status: ExclusionsPageStatus = "loading";
    // The list from the last load or the last successful save (R318).
    private exclusions: WorkflowExclusion[] = [];
    private names = new Map<string, SettingsUserName>();
    private namesFailed = false;
    private tab: ExclusionTab = "active";
    private search = "";
    private sortDirection: ExclusionsSortDirection = "asc";
    private dialog: ExclusionDialogRequest | null = null;
    // Every load and dispose starts a new one; an older answer is dropped.
    private loadToken = 0;
    // Every name lookup, load and dispose starts a new one; an older lookup's answer is dropped (R321).
    private namesToken = 0;

    constructor(
        private getWorkflowSettingsUseCase: GetWorkflowSettingsUseCase.Interface,
        private listWorkflowUsersUseCase: ListWorkflowUsersUseCase.Interface
    ) {
        makeAutoObservable<
            ExclusionsPagePresenterImpl,
            | "getWorkflowSettingsUseCase"
            | "listWorkflowUsersUseCase"
            | "exclusions"
            | "names"
            | "dialog"
            | "loadToken"
            | "namesToken"
        >(this, {
            getWorkflowSettingsUseCase: false,
            listWorkflowUsersUseCase: false,
            exclusions: observableRef,
            names: observableRef,
            dialog: observableRef,
            loadToken: false,
            namesToken: false
        });
    }

    get vm(): Abstraction.ViewModel {
        // The status is computed for the moment the view model is read; the page does not tick (R319).
        const now = Date.now();
        const rows = this.buildRows(now);
        return {
            status: this.status,
            canAdd: this.canManage && this.status === "ready",
            tab: this.tab,
            tabs: TABS,
            search: this.search,
            sortDirection: this.sortDirection,
            rows,
            empty: this.buildEmpty(rows.length),
            namesFailed: this.namesFailed,
            dialog: this.dialog
        };
    }

    async init(params: ExclusionsPageInitParams): Promise<void> {
        this.dispose();
        this.canManage = params.canManage;
        this.timeZone = params.timeZone;
        if (!params.canManage) {
            this.status = "noAccess";
            return;
        }
        await this.reload();
    }

    async reload(): Promise<void> {
        if (!this.canManage) {
            return;
        }
        this.loadToken += 1;
        // A lookup of an earlier list is dropped; the new list starts its own.
        this.namesToken += 1;
        const token = this.loadToken;
        this.status = "loading";
        this.dialog = null;
        const result = await this.getWorkflowSettingsUseCase.execute();
        if (result.isFail()) {
            if (token === this.loadToken) {
                this.applyLoadFailure(result.error);
            }
            return;
        }
        const settings = result.value;
        if (token !== this.loadToken) {
            return;
        }
        this.applyLoaded(settings);
        // The list is ready now, so the lookup runs.
        await this.retryNames();
    }

    /*
     * Names the users of the list (R321): the ids without a name, in chunks of 200, concurrently.
     * A failed chunk leaves its ids unknown and shows the banner; `NotAuthorized` shows no access.
     */
    async retryNames(): Promise<void> {
        if (this.status !== "ready") {
            return;
        }
        const ids = collectNameLookupIds(this.exclusions, this.names);
        this.namesToken += 1;
        const token = this.namesToken;
        if (ids.length === 0) {
            this.namesFailed = false;
            return;
        }
        const answers = await lookupUserNames(this.listWorkflowUsersUseCase, ids);
        if (token !== this.namesToken) {
            return;
        }
        this.applyNameAnswers(answers);
    }

    setTab(tab: ExclusionTab): void {
        this.tab = tab;
    }

    setSearch(search: string): void {
        this.search = search;
    }

    toggleSort(): void {
        this.sortDirection = this.sortDirection === "asc" ? "desc" : "asc";
    }

    openAdd(): void {
        // Nothing opens before a list is loaded: a save from an unloaded list would wipe the record (R329).
        if (this.status !== "ready") {
            return;
        }
        this.dialog = { kind: "add", userId: null };
    }

    openEdit(userId: string): void {
        if (!this.canOpen(userId)) {
            return;
        }
        this.dialog = { kind: "edit", userId };
    }

    openRemove(userId: string): void {
        if (!this.canOpen(userId)) {
            return;
        }
        this.dialog = { kind: "remove", userId };
    }

    closeDialog(): void {
        this.dialog = null;
    }

    getExclusions(): WorkflowExclusion[] {
        return this.exclusions;
    }

    getTimeZone(): string {
        return this.timeZone;
    }

    getUserName(userId: string): SettingsUserName {
        const known = this.names.get(userId);
        if (known !== undefined) {
            return known;
        }
        return toUnknownName(userId);
    }

    applySaved(params: ApplySavedParams): void {
        this.exclusions = params.settings.exclusions;
        const user = params.user;
        if (user !== null) {
            const names = new Map(this.names);
            names.set(user.id, {
                userId: user.id,
                label: user.displayName,
                state: "found",
                teamNames: user.teams.map(team => team.name)
            });
            this.names = names;
        }
        // After an add the new entry is active, so the Active tab shows it (Q66).
        if (params.change === "add") {
            this.tab = "active";
        }
        // Names only for ids the saved record brings that the page does not know yet (R318).
        void this.retryNames();
    }

    dispose(): void {
        this.loadToken += 1;
        this.namesToken += 1;
        this.canManage = false;
        this.timeZone = "UTC";
        this.status = "loading";
        this.exclusions = [];
        this.names = new Map();
        this.namesFailed = false;
        this.tab = "active";
        this.search = "";
        this.dialog = null;
    }

    private applyNameAnswers(answers: UserNamesAnswer[]): void {
        const applied = applyNameAnswers(this.names, answers);
        if (applied.noAccess) {
            this.status = "noAccess";
            this.dialog = null;
            return;
        }
        this.names = applied.names;
        this.namesFailed = applied.failed;
    }

    private applyLoaded(settings: WorkflowSettings): void {
        this.exclusions = settings.exclusions;
        this.status = "ready";
    }

    private applyLoadFailure(error: GetWorkflowSettingsUseCase.Error): void {
        if (isNotAuthorized(error)) {
            this.status = "noAccess";
            return;
        }
        // A transport failure and any other server error show the same load error (Copy gap 3).
        this.status = "failed";
    }

    private hasEntry(userId: string): boolean {
        return this.exclusions.some(exclusion => exclusion.userId === userId);
    }

    private canOpen(userId: string): boolean {
        return this.status === "ready" && this.hasEntry(userId);
    }

    private buildLabels(list: WorkflowExclusion[]): Map<string, string> {
        const labels = new Map<string, string>();
        for (const exclusion of list) {
            const name = this.getUserName(exclusion.userId);
            labels.set(exclusion.userId, name.label);
        }
        return labels;
    }

    private buildRows(now: number): ExclusionRowVm[] {
        if (this.status !== "ready") {
            return [];
        }
        const tabbed = filterExclusions(this.exclusions, { tab: this.tab, now });
        const labels = this.buildLabels(tabbed);
        const searched = searchExclusionsByName(tabbed, labels, this.search);
        const sorted = sortExclusions(searched, labels);
        if (this.sortDirection === "desc") {
            sorted.reverse();
        }
        return sorted.map(exclusion => {
            const name = this.getUserName(exclusion.userId);
            return buildExclusionRowVm(exclusion, name, now, this.timeZone);
        });
    }

    private buildEmpty(rowCount: number): ExclusionsEmptyVm | null {
        if (this.status !== "ready" || rowCount > 0) {
            return null;
        }
        return getExclusionsEmptyState({
            total: this.exclusions.length,
            tab: this.tab,
            search: this.search.trim()
        });
    }
}

export const ExclusionsPagePresenter = Abstraction.createImplementation({
    implementation: ExclusionsPagePresenterImpl,
    dependencies: [GetWorkflowSettingsUseCase, ListWorkflowUsersUseCase]
});
