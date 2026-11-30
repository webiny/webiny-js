import { action } from "mobx";
import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { PickerOption } from "~/components/picker/PickerOption.js";
import type { WorkflowUserSummary } from "~/editor/domain/types.js";
import { SEARCH_DEBOUNCE_MS } from "~/editor/presentation/editor/constants.js";
import { USER_SEARCH_LIMIT } from "~/editor/presentation/editor/constants.js";
import { WorkflowEditorToasts } from "~/editor/toasts/abstractions.js";
import { ListWorkflowUsersUseCase } from "~/config/useCases/listWorkflowUsers/abstractions.js";
import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import type { WorkflowSettings } from "~/settings/domain/types.js";
import type { ForcePublishSource } from "~/settings/presentation/forcePublishPage/ForcePublishSource.js";
import { toUserNameOption } from "~/settings/presentation/exclusionsPage/toUserNameOption.js";
import { toExclusionUserOption } from "~/settings/presentation/exclusionDialog/toExclusionUserOption.js";
import { getExclusionSaveError } from "~/settings/presentation/getExclusionSaveError.js";
import { UpdateWorkflowSettingsUseCase } from "~/settings/useCases/updateWorkflowSettings/abstractions.js";
import { ForcePublishDialogPresenter as Abstraction } from "./abstractions.js";
import type { ForcePublishDialogAppVm } from "./abstractions.js";
import type { ForcePublishDialogInitParams } from "./abstractions.js";
import type { ForcePublishDialogTargetsVm } from "./abstractions.js";
import type { ForcePublishDialogUserVm } from "./abstractions.js";

const ADD_TITLE = "Add user to force publish";
const EDIT_TITLE = "Edit force publish";
const ADD = "Add";
const SAVE = "Save";
const SAVING = "Saving…";
const CHOOSE_USER = "Choose a user.";
const CHOOSE_APP = "Choose an app.";
const CHOOSE_TARGETS = "Choose at least one target.";
const ALREADY_LISTED = "This user can already force publish in this app.";
const USERS_FAILED = "Could not load users.";
const ADDED_TOAST = "Force publish added";
const UPDATED_TOAST = "Force publish updated";

type DialogMode = "add" | "edit";

/*
 * The Add and Edit dialog of the Force publish page: builds the whole list from the page's
 * last-loaded list with exactly one change, saves it as `{ publishingOverrides }`, and hands the
 * server's record back. In Edit the user and the app are fixed and only the row's targets change.
 */
class ForcePublishDialogPresenterImpl implements Abstraction.Interface {
    private source: ForcePublishSource | null = null;
    private mode: DialogMode = "add";
    private userId: string | null = null;
    // The user picked in Add, handed to the page with the saved record.
    private pickedUser: WorkflowUserSummary | null = null;
    private appId: string | null = null;
    private targets: string[] = [];
    private userError: string | null = null;
    private appError: string | null = null;
    private targetsError: string | null = null;
    private alert: string | null = null;
    private saving = false;
    private results: WorkflowUserSummary[] = [];
    private searchFailed = false;
    // Every init and dispose starts a new run; a save of an older run touches nothing.
    private runToken = 0;
    private searchToken = 0;
    private searchTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(
        private updateWorkflowSettingsUseCase: UpdateWorkflowSettingsUseCase.Interface,
        private listWorkflowUsersUseCase: ListWorkflowUsersUseCase.Interface,
        private toasts: WorkflowEditorToasts.Interface
    ) {
        makeAutoObservable<
            ForcePublishDialogPresenterImpl,
            | "updateWorkflowSettingsUseCase"
            | "listWorkflowUsersUseCase"
            | "toasts"
            | "source"
            | "pickedUser"
            | "targets"
            | "results"
            | "runToken"
            | "searchToken"
            | "searchTimer"
        >(this, {
            updateWorkflowSettingsUseCase: false,
            listWorkflowUsersUseCase: false,
            toasts: false,
            source: observableRef,
            pickedUser: observableRef,
            targets: observableRef,
            results: observableRef,
            runToken: false,
            searchToken: false,
            searchTimer: false
        });
    }

    get vm(): Abstraction.ViewModel {
        return {
            title: this.mode === "add" ? ADD_TITLE : EDIT_TITLE,
            user: this.buildUserVm(),
            app: this.buildAppVm(),
            targets: this.buildTargetsVm(),
            alert: this.alert,
            confirmLabel: this.getConfirmLabel(),
            saving: this.saving
        };
    }

    init(params: ForcePublishDialogInitParams): void {
        this.dispose();
        this.source = params.source;
    }

    openAdd(): void {
        if (this.source === null) {
            return;
        }
        this.mode = "add";
        this.searchUsers("");
    }

    openEdit(row: WorkflowPublishingOverride): void {
        if (this.source === null) {
            return;
        }
        this.mode = "edit";
        this.userId = row.userId;
        this.appId = row.app;
        this.targets = [...row.targets];
    }

    searchUsers(search: string): void {
        if (this.mode !== "add") {
            return;
        }
        this.cancelSearchTimer();
        // The search starts now for an empty text and after the debounce otherwise. It is an action,
        // so the timer's run changes the state the way a call of the presenter does.
        const runSearch = action(async (): Promise<void> => {
            this.searchToken += 1;
            const token = this.searchToken;
            this.searchFailed = false;
            let query: string | null = null;
            if (search !== "") {
                query = search;
            }
            try {
                const result = await this.listWorkflowUsersUseCase.execute({
                    search: query,
                    ids: null,
                    teamIds: null,
                    limit: USER_SEARCH_LIMIT
                });
                if (token === this.searchToken) {
                    this.results = result.users;
                    this.searchFailed = false;
                }
            } catch {
                // The next search retries.
                if (token === this.searchToken) {
                    this.searchFailed = true;
                }
            }
        });
        if (search === "") {
            void runSearch();
            return;
        }
        this.searchTimer = setTimeout(() => {
            this.searchTimer = null;
            void runSearch();
        }, SEARCH_DEBOUNCE_MS);
    }

    // Every field is frozen while saving, so a failed save shows only what was sent.
    setUser(userId: string | null): void {
        if (this.mode !== "add" || this.saving) {
            return;
        }
        if (userId === null) {
            this.userId = null;
            this.pickedUser = null;
            return;
        }
        const user = this.results.find(item => item.id === userId);
        if (user === undefined) {
            return;
        }
        this.userId = userId;
        this.pickedUser = user;
        this.userError = null;
        this.appError = null;
    }

    setApp(appId: string | null): void {
        if (this.mode !== "add" || this.saving) {
            return;
        }
        if (appId !== null && !this.isRegistered(appId)) {
            return;
        }
        if (appId !== this.appId) {
            // The targets of one app mean nothing in another.
            this.targets = [];
            this.targetsError = null;
        }
        this.appId = appId;
        this.appError = null;
    }

    setTargets(targets: string[]): void {
        if (this.saving) {
            return;
        }
        this.targets = targets;
        this.targetsError = null;
    }

    async submit(): Promise<void> {
        const source = this.source;
        if (source === null || this.saving) {
            return;
        }
        // The next submit clears the alert; editing a field does not.
        this.alert = null;
        const userId = this.userId;
        const appId = this.appId;
        const invalid = this.validate();
        if (invalid || userId === null || appId === null) {
            return;
        }

        const row: WorkflowPublishingOverride = { userId, app: appId, targets: [...this.targets] };
        // The whole list from the last load plus exactly this change (D106).
        const list = source.getOverrides();
        let publishingOverrides: WorkflowPublishingOverride[];
        if (this.mode === "add") {
            publishingOverrides = [...list, row];
        } else {
            publishingOverrides = list.map(item => {
                if (item.userId === userId && item.app === appId) {
                    return { ...item, targets: row.targets };
                }
                return item;
            });
        }
        const toast = this.mode === "add" ? ADDED_TOAST : UPDATED_TOAST;
        const user = this.pickedUser;
        const token = this.runToken;
        this.saving = true;

        let saved: WorkflowSettings;
        try {
            saved = await this.updateWorkflowSettingsUseCase.execute({ publishingOverrides });
        } catch (error) {
            if (token === this.runToken) {
                // The dialog stays open with every entered value.
                this.saving = false;
                this.alert = getExclusionSaveError(error);
            }
            return;
        }
        if (token !== this.runToken) {
            return;
        }
        this.saving = false;
        this.toasts.success(toast);
        source.applySaved({ settings: saved, user });
        source.closeDialog();
    }

    cancel(): void {
        // Cancel, close and Escape do nothing while saving.
        if (this.saving) {
            return;
        }
        const source = this.source;
        if (source === null) {
            return;
        }
        source.closeDialog();
    }

    dispose(): void {
        this.runToken += 1;
        this.searchToken += 1;
        this.cancelSearchTimer();
        this.source = null;
        this.mode = "add";
        this.userId = null;
        this.pickedUser = null;
        this.appId = null;
        this.targets = [];
        this.userError = null;
        this.appError = null;
        this.targetsError = null;
        this.alert = null;
        this.saving = false;
        this.results = [];
        this.searchFailed = false;
    }

    // Sets the field errors and answers whether any field is invalid.
    private validate(): boolean {
        let invalid = false;
        if (this.userId === null) {
            this.userError = CHOOSE_USER;
            invalid = true;
        }
        if (this.appId === null) {
            this.appError = CHOOSE_APP;
            invalid = true;
        } else if (this.mode === "add" && this.isListed(this.userId, this.appId)) {
            this.appError = ALREADY_LISTED;
            invalid = true;
        }
        if (this.targets.length === 0) {
            this.targetsError = CHOOSE_TARGETS;
            invalid = true;
        }
        return invalid;
    }

    private isRegistered(appId: string): boolean {
        const source = this.source;
        if (source === null) {
            return false;
        }
        return source.getApps().some(app => app.id === appId);
    }

    private isListed(userId: string | null, appId: string): boolean {
        const source = this.source;
        if (source === null || userId === null) {
            return false;
        }
        return source.getOverrides().some(item => item.userId === userId && item.app === appId);
    }

    private buildUserVm(): ForcePublishDialogUserVm {
        const source = this.source;
        if (this.mode === "edit") {
            let selected: PickerOption | null = null;
            if (source !== null && this.userId !== null) {
                const name = source.getUserName(this.userId);
                // The locked User field shows the page's name.
                selected = toUserNameOption(name, null);
            }
            return { value: this.userId, selected, options: [], locked: true, error: null };
        }

        const options = this.results.map(user => toExclusionUserOption(user, false));
        let selected: PickerOption | null = null;
        if (this.pickedUser !== null) {
            selected = toExclusionUserOption(this.pickedUser, false);
        }
        let error = this.userError;
        if (error === null && this.searchFailed) {
            error = USERS_FAILED;
        }
        return { value: this.userId, selected, options, locked: false, error };
    }

    private buildAppVm(): ForcePublishDialogAppVm {
        const source = this.source;
        let options = source === null ? [] : source.getApps();
        if (this.mode === "edit") {
            options = options.filter(app => app.id === this.appId);
        }
        let error = this.appError;
        // A second row for the same user and app is refused as soon as both are picked.
        if (
            error === null &&
            this.mode === "add" &&
            this.appId !== null &&
            this.isListed(this.userId, this.appId)
        ) {
            error = ALREADY_LISTED;
        }
        return {
            value: this.appId,
            options: options.map(app => ({ id: app.id, label: app.label })),
            locked: this.mode === "edit",
            error
        };
    }

    private buildTargetsVm(): ForcePublishDialogTargetsVm {
        const source = this.source;
        let Renderer: ForcePublishDialogTargetsVm["Renderer"] = null;
        if (source !== null && this.appId !== null) {
            const app = source.getApps().find(item => item.id === this.appId);
            if (app !== undefined) {
                Renderer = app.TargetsRenderer;
            }
        }
        return { Renderer, value: this.targets, error: this.targetsError };
    }

    private getConfirmLabel(): string {
        if (this.saving) {
            return SAVING;
        }
        if (this.mode === "add") {
            return ADD;
        }
        return SAVE;
    }

    private cancelSearchTimer(): void {
        if (this.searchTimer !== null) {
            clearTimeout(this.searchTimer);
            this.searchTimer = null;
        }
    }
}

export const ForcePublishDialogPresenter = Abstraction.createImplementation({
    implementation: ForcePublishDialogPresenterImpl,
    dependencies: [UpdateWorkflowSettingsUseCase, ListWorkflowUsersUseCase, WorkflowEditorToasts]
});
