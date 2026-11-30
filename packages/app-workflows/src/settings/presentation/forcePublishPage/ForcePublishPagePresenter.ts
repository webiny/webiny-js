import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { GraphQLOperationError } from "@webiny/app/errors/index.js";
import type { WorkflowUserList } from "~/editor/domain/types.js";
import { chunkIds } from "~/editor/presentation/editor/chunkIds.js";
import { USER_IDS_LIMIT } from "~/editor/presentation/editor/constants.js";
import { ListWorkflowUsersUseCase } from "~/config/useCases/listWorkflowUsers/abstractions.js";
import { SettingsErrorCode } from "~/settings/domain/SettingsErrorCode.js";
import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import { ForcePublishApp } from "~/settings/apps/abstractions.js";
import { GetWorkflowSettingsUseCase } from "~/settings/useCases/getWorkflowSettings/abstractions.js";
import type { ExclusionUserName } from "~/settings/presentation/exclusionsPage/ExclusionsSource.js";
import { mergeUserNames } from "~/settings/presentation/exclusionsPage/mergeUserNames.js";
import { ForcePublishPagePresenter as Abstraction } from "./abstractions.js";
import type { ForcePublishDialogRequest } from "./abstractions.js";
import type { ForcePublishPageInitParams } from "./abstractions.js";
import type { ForcePublishPageStatus } from "./abstractions.js";
import type { ForcePublishRowVm } from "./abstractions.js";
import type { ForcePublishSavedParams } from "./ForcePublishSource.js";
import { buildForcePublishRowVm } from "./buildForcePublishRowVm.js";

// A user the page has no name for yet: the row shows the raw id.
const toUnknownName = (userId: string): ExclusionUserName => {
    return { userId, label: userId, state: "unknown", teamNames: [] };
};

const isNotAuthorized = (error: unknown): boolean => {
    if (!(error instanceof GraphQLOperationError)) {
        return false;
    }
    return error.code === SettingsErrorCode.NotAuthorized;
};

/*
 * The Force publish page: loads the whole list once the viewer may manage it, keeps it as the
 * last-loaded list, and builds the rows. The dialogs read and write through it as their
 * `ForcePublishSource`. Nothing opens before the list is loaded: a save from an unloaded list
 * would wipe the stored one.
 */
class ForcePublishPagePresenterImpl implements Abstraction.Interface {
    private canManage = false;
    private status: ForcePublishPageStatus = "loading";
    // The list from the last load or the last successful save.
    private overrides: WorkflowPublishingOverride[] = [];
    private names = new Map<string, ExclusionUserName>();
    private namesFailed = false;
    private dialog: ForcePublishDialogRequest | null = null;
    // Every load and dispose starts a new one; an older answer is dropped.
    private loadToken = 0;
    // Every name lookup, load and dispose starts a new one; an older lookup's answer is dropped.
    private namesToken = 0;

    constructor(
        private getWorkflowSettingsUseCase: GetWorkflowSettingsUseCase.Interface,
        private listWorkflowUsersUseCase: ListWorkflowUsersUseCase.Interface,
        private apps: ForcePublishApp.Interface[]
    ) {
        makeAutoObservable<
            ForcePublishPagePresenterImpl,
            | "getWorkflowSettingsUseCase"
            | "listWorkflowUsersUseCase"
            | "apps"
            | "overrides"
            | "names"
            | "dialog"
            | "loadToken"
            | "namesToken"
        >(this, {
            getWorkflowSettingsUseCase: false,
            listWorkflowUsersUseCase: false,
            apps: false,
            overrides: observableRef,
            names: observableRef,
            dialog: observableRef,
            loadToken: false,
            namesToken: false
        });
    }

    get vm(): Abstraction.ViewModel {
        const rows = this.buildRows();
        return {
            status: this.status,
            canAdd: this.canManage && this.status === "ready" && this.apps.length > 0,
            rows,
            empty: this.status === "ready" && rows.length === 0,
            namesFailed: this.namesFailed,
            dialog: this.dialog
        };
    }

    async init(params: ForcePublishPageInitParams): Promise<void> {
        this.dispose();
        this.canManage = params.canManage;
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
        let settings: WorkflowSettings;
        try {
            settings = await this.getWorkflowSettingsUseCase.execute();
        } catch (error) {
            if (token === this.loadToken) {
                this.applyLoadFailure(error);
            }
            return;
        }
        if (token !== this.loadToken) {
            return;
        }
        this.overrides = settings.publishingOverrides;
        this.status = "ready";
        // The list is ready now, so the lookup runs.
        await this.retryNames();
    }

    /*
     * Names the users of the list: the ids without a name, in chunks of 200, concurrently. A failed
     * chunk leaves its ids unknown and shows the banner; `NotAuthorized` shows no access.
     */
    async retryNames(): Promise<void> {
        if (this.status !== "ready") {
            return;
        }
        const ids = this.collectNameLookupIds();
        this.namesToken += 1;
        const token = this.namesToken;
        if (ids.length === 0) {
            this.namesFailed = false;
            return;
        }
        const chunks = chunkIds(ids, USER_IDS_LIMIT);
        const calls = chunks.map(chunk => {
            // A synchronous throw of the call becomes a rejection, which allSettled catches.
            return Promise.resolve().then(() => {
                return this.listWorkflowUsersUseCase.execute({
                    search: null,
                    ids: chunk,
                    teamIds: null,
                    limit: null
                });
            });
        });
        const answers = await Promise.allSettled(calls);
        if (token !== this.namesToken) {
            return;
        }
        this.applyNameAnswers(answers);
    }

    openAdd(): void {
        if (this.status !== "ready" || this.apps.length === 0) {
            return;
        }
        this.dialog = { kind: "add", userId: null, app: null };
    }

    openEdit(userId: string, app: string): void {
        if (!this.canOpen(userId, app) || !this.isRegistered(app)) {
            return;
        }
        this.dialog = { kind: "edit", userId, app };
    }

    openRemove(userId: string, app: string): void {
        if (!this.canOpen(userId, app)) {
            return;
        }
        this.dialog = { kind: "remove", userId, app };
    }

    closeDialog(): void {
        this.dialog = null;
    }

    getOverrides(): WorkflowPublishingOverride[] {
        return this.overrides;
    }

    getApps(): ForcePublishApp.Interface[] {
        return this.apps;
    }

    getUserName(userId: string): ExclusionUserName {
        const known = this.names.get(userId);
        if (known !== undefined) {
            return known;
        }
        return toUnknownName(userId);
    }

    applySaved(params: ForcePublishSavedParams): void {
        this.overrides = params.settings.publishingOverrides;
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
        // Names only for ids the saved record brings that the page does not know yet.
        void this.retryNames();
    }

    dispose(): void {
        this.loadToken += 1;
        this.namesToken += 1;
        this.canManage = false;
        this.status = "loading";
        this.overrides = [];
        this.names = new Map();
        this.namesFailed = false;
        this.dialog = null;
    }

    private collectNameLookupIds(): string[] {
        const ids: string[] = [];
        const seen = new Set<string>();
        for (const override of this.overrides) {
            if (seen.has(override.userId)) {
                continue;
            }
            seen.add(override.userId);
            const name = this.names.get(override.userId);
            // Found and deleted users are never asked again.
            if (name !== undefined && name.state !== "unknown") {
                continue;
            }
            ids.push(override.userId);
        }
        return ids;
    }

    private applyNameAnswers(answers: PromiseSettledResult<WorkflowUserList>[]): void {
        let names = this.names;
        let failed = false;
        for (const answer of answers) {
            if (answer.status === "fulfilled") {
                names = mergeUserNames(names, answer.value);
                continue;
            }
            if (isNotAuthorized(answer.reason)) {
                this.status = "noAccess";
                this.dialog = null;
                return;
            }
            failed = true;
        }
        this.names = names;
        this.namesFailed = failed;
    }

    private applyLoadFailure(error: unknown): void {
        if (isNotAuthorized(error)) {
            this.status = "noAccess";
            return;
        }
        // A transport failure and any other server error show the same load error.
        this.status = "failed";
    }

    private isRegistered(appId: string): boolean {
        return this.apps.some(app => app.id === appId);
    }

    private canOpen(userId: string, app: string): boolean {
        if (this.status !== "ready") {
            return false;
        }
        return this.overrides.some(item => item.userId === userId && item.app === app);
    }

    private buildRows(): ForcePublishRowVm[] {
        if (this.status !== "ready") {
            return [];
        }
        return this.overrides.map(override => {
            const name = this.getUserName(override.userId);
            const app = this.apps.find(item => item.id === override.app);
            return buildForcePublishRowVm(override, name, app);
        });
    }
}

export const ForcePublishPagePresenter = Abstraction.createImplementation({
    implementation: ForcePublishPagePresenterImpl,
    dependencies: [
        GetWorkflowSettingsUseCase,
        ListWorkflowUsersUseCase,
        [ForcePublishApp, { multiple: true }]
    ]
});
