import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { ListWorkflowUsersUseCase } from "~/admin/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowExclusion } from "~/admin/settings/domain/types.js";
import type { WorkflowSettings } from "~/admin/settings/domain/types.js";
import type { ExclusionTab } from "~/admin/settings/model/list/ExclusionTab.js";
import type { ExclusionsEmptyVm } from "~/admin/settings/model/list/ExclusionsEmptyVm.js";
import { ExclusionList } from "~/admin/settings/model/list/ExclusionList.js";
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
import { ExclusionRow } from "~/admin/settings/presentation/exclusionsPage/ExclusionRow.js";
import { IdChunks } from "~/admin/editor/presentation/editor/IdChunks.js";
import { USER_IDS_LIMIT } from "~/admin/editor/presentation/editor/constants.js";
import { UserNames } from "~/admin/settings/presentation/userNames/UserNames.js";
import { SettingsSaveError } from "~/admin/settings/presentation/userNames/SettingsSaveError.js";
import type { UserNamesAnswer } from "~/admin/settings/presentation/userNames/UserNames.js";

const TABS: ExclusionTabVm[] = [
    { id: "active", label: "Active" },
    { id: "expired", label: "Expired" },
    { id: "all", label: "All" }
];

class ExclusionsPagePresenterImpl implements Abstraction.Interface {
    private canManage = false;
    private timeZone = "UTC";
    private status: ExclusionsPageStatus = "loading";
    private exclusions: WorkflowExclusion[] = [];
    private names = UserNames.empty();
    private namesFailed = false;
    private tab: ExclusionTab = "active";
    private search = "";
    private sortDirection: ExclusionsSortDirection = "asc";
    private dialog: ExclusionDialogRequest | null = null;
    private loadToken = 0;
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
        await this.retryNames();
    }

    async retryNames(): Promise<void> {
        if (this.status !== "ready") {
            return;
        }
        const ids = this.names.missingIds(this.exclusions);
        this.namesToken += 1;
        const token = this.namesToken;
        if (ids.length === 0) {
            this.namesFailed = false;
            return;
        }
        const answers = await this.lookupNames(ids);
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
        return UserNames.unknown(userId);
    }

    applySaved(params: ApplySavedParams): void {
        this.exclusions = params.settings.exclusions;
        const user = params.user;
        if (user !== null) {
            this.names = this.names.withFound(user);
        }
        if (params.change === "add") {
            this.tab = "active";
        }
        void this.retryNames();
    }

    dispose(): void {
        this.loadToken += 1;
        this.namesToken += 1;
        this.canManage = false;
        this.timeZone = "UTC";
        this.status = "loading";
        this.exclusions = [];
        this.names = UserNames.empty();
        this.namesFailed = false;
        this.tab = "active";
        this.search = "";
        this.dialog = null;
    }

    private lookupNames(ids: string[]): Promise<UserNamesAnswer[]> {
        const chunks = IdChunks.of(ids, USER_IDS_LIMIT);
        const calls = chunks.map(chunk => {
            return this.listWorkflowUsersUseCase.execute({
                search: null,
                ids: chunk,
                teamIds: null,
                limit: null
            });
        });
        return Promise.all(calls);
    }

    private applyNameAnswers(answers: UserNamesAnswer[]): void {
        const applied = this.names.withAnswers(answers);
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
        if (SettingsSaveError.isNotAuthorized(error)) {
            this.status = "noAccess";
            return;
        }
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
        const tabbed = ExclusionList.from(this.exclusions).filter({ tab: this.tab, now });
        const labels = this.buildLabels(tabbed.toArray());
        const searched = tabbed.search(labels, this.search);
        const sorted = searched.sort(labels).toArray();
        if (this.sortDirection === "desc") {
            sorted.reverse();
        }
        return sorted.map(exclusion => {
            const name = this.getUserName(exclusion.userId);
            return ExclusionRow.toVm(exclusion, name, now, this.timeZone);
        });
    }

    private buildEmpty(rowCount: number): ExclusionsEmptyVm | null {
        if (this.status !== "ready" || rowCount > 0) {
            return null;
        }
        return ExclusionList.emptyState({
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
