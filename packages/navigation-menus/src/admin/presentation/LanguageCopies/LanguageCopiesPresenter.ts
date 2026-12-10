import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/abstractions.js";
import type { MenuLanguageOption } from "../MenuList/abstractions.js";
import { LanguageCopiesPresenter as Abstraction } from "./abstractions.js";
import type {
    CopyLineVm,
    CopyRootVm,
    ILanguageCopiesPresenter,
    LanguageCopiesListener,
    LanguageCopiesOpenInput,
    LanguageCopiesVm
} from "./abstractions.js";
import { CopyLine } from "./CopyLine.js";
import type { CopyLineAction, SourceChangesState } from "./CopyLine.js";
import { CreateCopyForm } from "./CreateCopyForm.js";

const ANY_LANGUAGE_LABEL = "Any language";
const CREATE_PERMISSION_REASON = "You are not allowed to create menus.";

const IDLE: CopyLineAction = { busy: false, error: null };

/**
 * The language copies drawer (Decisions 5, 6, 7), shown by the menu list and the editor. Runs
 * one `getMenuCopies` per open and one quiet re-read when the group's build ends; everything
 * else runs only on the user's request. An answer for a drawer that closed or opened another
 * menu meanwhile is dropped.
 */
class LanguageCopiesPresenterImpl implements ILanguageCopiesPresenter {
    private isOpen = false;
    private menuId: string | null = null;
    private listener: LanguageCopiesListener | null = null;
    private loading = false;
    private loadError: string | null = null;
    private data: MenuCopiesData | null = null;
    private languages: LanguageDto[] | null = null;
    private actions: Record<string, CopyLineAction> = {};
    private changes: Record<string, SourceChangesState> = {};
    private createForm: CreateCopyForm | null = null;
    /** Set on every open and close: an answer of an earlier session is dropped. */
    private session = 0;
    /** Set on every copies read: an older read's answer, or changes read before it, is dropped. */
    private readSeq = 0;
    private languagesRequested = false;
    private unsubscribe: (() => void) | null = null;

    constructor(
        private readonly getMenuCopies: GetMenuCopiesUseCase.Interface,
        private readonly createMenuCopy: CreateMenuCopyUseCase.Interface,
        private readonly previewMenuCopy: PreviewMenuCopyUseCase.Interface,
        private readonly changeMenuSyncMode: ChangeMenuSyncModeUseCase.Interface,
        private readonly syncMenuCopy: SyncMenuCopyUseCase.Interface,
        private readonly getMenuSourceChanges: GetMenuSourceChangesUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly buildMessages: MenuBuildMessages.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        makeAutoObservable<
            LanguageCopiesPresenterImpl,
            | "listener"
            | "data"
            | "languages"
            | "session"
            | "readSeq"
            | "languagesRequested"
            | "unsubscribe"
            | "getMenuCopies"
            | "createMenuCopy"
            | "previewMenuCopy"
            | "changeMenuSyncMode"
            | "syncMenuCopy"
            | "getMenuSourceChanges"
            | "permissions"
            | "buildMessages"
            | "listLanguages"
        >(this, {
            vm: computed,
            listener: observableRef,
            data: observableRef,
            languages: observableRef,
            session: false,
            readSeq: false,
            languagesRequested: false,
            unsubscribe: false,
            getMenuCopies: false,
            createMenuCopy: false,
            previewMenuCopy: false,
            changeMenuSyncMode: false,
            syncMenuCopy: false,
            getMenuSourceChanges: false,
            permissions: false,
            buildMessages: false,
            listLanguages: false
        });
    }

    get vm(): LanguageCopiesVm {
        const form = this.createForm;
        return {
            open: this.isOpen,
            loading: this.loading,
            loadError: this.loadError,
            root: this.root(),
            copies: this.lines(),
            createDisabledReason: this.permissions.canCreate("menu")
                ? null
                : CREATE_PERMISSION_REASON,
            create: form ? form.toVm(this.createLanguageOptions()) : null
        };
    }

    open(input: LanguageCopiesOpenInput): void {
        this.reset();
        this.session++;
        this.isOpen = true;
        this.menuId = input.menuId;
        this.listener = input.listener;
        this.unsubscribe?.();
        this.unsubscribe = this.buildMessages.subscribe(groupId => this.buildEnded(groupId));
        void this.loadLanguages();
        void this.read(false);
    }

    close(): void {
        this.session++;
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.reset();
        this.isOpen = false;
    }

    async setSyncMode(menuId: string, syncMode: SyncMode): Promise<void> {
        const line = this.lines().find(item => item.menuId === menuId);
        const option = line?.syncModeOptions.find(item => item.value === syncMode);
        if (!line || !option || option.disabled || line.syncModeDisabled) {
            return;
        }
        const session = this.session;
        this.actions = { ...this.actions, [menuId]: { busy: true, error: null } };
        const result = await this.changeMenuSyncMode.execute(menuId, syncMode);
        if (session !== this.session) {
            return;
        }
        if (result.isFail()) {
            this.actionDone(menuId, result.error.message);
            return;
        }
        const changed = this.withCopySyncMode(menuId, result.value.syncMode ?? syncMode);
        this.actionDone(menuId, null);
        if (changed) {
            this.listener?.copiesChanged(changed);
        }
    }

    async syncNow(menuId: string): Promise<void> {
        const line = this.lines().find(item => item.menuId === menuId);
        if (!line || line.busy || line.syncNowDisabledReason !== null) {
            return;
        }
        const session = this.session;
        this.actions = { ...this.actions, [menuId]: { busy: true, error: null } };
        const result = await this.syncMenuCopy.execute(menuId);
        if (session !== this.session) {
            return;
        }
        if (result.isFail()) {
            this.actionDone(menuId, result.error.message);
            return;
        }
        this.markSyncPending(menuId);
        this.actionDone(menuId, null);
    }

    toggleChanges(menuId: string, open: boolean): void {
        const copy = this.data?.copies.find(item => item.menuId === menuId);
        if (!copy?.sourceHasChanges) {
            return;
        }
        const state = this.changes[menuId] ?? {
            open: false,
            loading: false,
            error: null,
            items: null
        };
        const load = open && state.items === null && !state.loading;
        this.changes = {
            ...this.changes,
            [menuId]: { ...state, open, loading: state.loading || load, error: null }
        };
        if (load) {
            void this.loadChanges(menuId);
        }
    }

    openCreate(): void {
        const data = this.data;
        if (!this.isOpen || !data || !this.permissions.canCreate("menu")) {
            return;
        }
        this.createForm?.dispose();
        this.createForm = new CreateCopyForm(this.previewMenuCopy, this.createMenuCopy, {
            rootMenuId: data.rootMenuId,
            canPublish: this.permissions.canPublish("menu")
        });
    }

    closeCreate(): void {
        this.createForm?.dispose();
        this.createForm = null;
    }

    setCreateLanguage(language: string): void {
        this.createForm?.setLanguage(language);
    }

    setCreateSyncMode(syncMode: SyncMode): void {
        this.createForm?.setSyncMode(syncMode);
    }

    async createCopy(): Promise<string | null> {
        const form = this.createForm;
        if (!form) {
            return null;
        }
        const session = this.session;
        const menuId = await form.submit();
        if (menuId === null || session !== this.session) {
            return menuId;
        }
        this.closeCreate();
        const data = await this.read(true);
        const changed = data ?? this.data;
        if (changed && session === this.session) {
            this.listener?.copiesChanged(changed);
        }
        return menuId;
    }

    dispose(): void {
        this.close();
    }

    private root(): CopyRootVm | null {
        const root = this.data?.root;
        if (!root) {
            return null;
        }
        return {
            menuId: root.menuId,
            label: `${this.languageLabel(root.language)} · original`,
            title: root.title,
            status: CopyLine.statusTag(root.status)
        };
    }

    private lines(): CopyLineVm[] {
        const data = this.data;
        if (!data) {
            return [];
        }
        const listener = this.listener;
        const permissions = {
            canEdit: this.permissions.canEdit("menu"),
            canPublish: this.permissions.canPublish("menu")
        };
        const sourceLanguageLabel = this.languageLabel(data.root.language);
        const lines = data.copies.map(copy =>
            CopyLine.from({
                copy,
                languageLabel: this.languageLabel(copy.language),
                sourceLanguageLabel,
                permissions,
                dirty: listener?.hasUnsavedChanges(copy.menuId) ?? false,
                action: this.actions[copy.menuId] ?? IDLE,
                changes: this.changes[copy.menuId] ?? null
            }).toVm()
        );
        return lines.sort((a, b) => a.languageLabel.localeCompare(b.languageLabel));
    }

    /** The languages without the original's and every copy's (Decision 7). */
    private createLanguageOptions(): MenuLanguageOption[] {
        const data = this.data;
        if (!data) {
            return [];
        }
        const taken = new Set<string | null>([
            data.root.language,
            ...data.copies.map(copy => copy.language)
        ]);
        const languages = this.languages ?? [];
        return languages
            .filter(language => !taken.has(language.code))
            .map(language => ({ code: language.code, label: language.name }));
    }

    /** The language name when known, else the code. */
    private languageLabel(language: string | null): string {
        if (!language) {
            return ANY_LANGUAGE_LABEL;
        }
        return this.languages?.find(item => item.code === language)?.name ?? language;
    }

    /** One `getMenuCopies`; the copies read, or null when it failed or was dropped. */
    private async read(quiet: boolean): Promise<MenuCopiesData | null> {
        const menuId = this.menuId;
        if (!menuId) {
            return null;
        }
        const session = this.session;
        const seq = ++this.readSeq;
        if (!quiet) {
            this.loading = true;
            this.loadError = null;
        }
        const result = await this.getMenuCopies.execute(menuId);
        if (session !== this.session || seq !== this.readSeq) {
            return null;
        }
        if (result.isFail()) {
            const message = result.error.message;
            runInAction(() => {
                this.loading = false;
                // A quiet re-read keeps what the drawer shows.
                if (!quiet) {
                    this.loadError = message;
                }
            });
            return null;
        }
        const data = result.value;
        runInAction(() => {
            this.loading = false;
            this.loadError = null;
            this.data = data;
            // A sync may have changed them: the items close and load again on request.
            this.changes = {};
        });
        this.listener?.copiesRead(data);
        return data;
    }

    private buildEnded(groupId: string): void {
        // The group id is the root's menu id (spec 5.3).
        if (!this.isOpen || this.data?.rootMenuId !== groupId) {
            return;
        }
        void this.read(true);
    }

    private async loadLanguages(): Promise<void> {
        if (!this.listLanguages || this.languagesRequested) {
            return;
        }
        this.languagesRequested = true;
        const result = await this.listLanguages.execute();
        // A failed read leaves the codes as labels and no language to create a copy in.
        if (result.isFail()) {
            return;
        }
        const languages = result.value;
        runInAction(() => {
            this.languages = languages;
        });
    }

    private async loadChanges(menuId: string): Promise<void> {
        const session = this.session;
        const seq = this.readSeq;
        const result = await this.getMenuSourceChanges.execute(menuId);
        const state = this.changes[menuId];
        if (session !== this.session || seq !== this.readSeq || !state) {
            return;
        }
        runInAction(() => {
            if (result.isFail()) {
                this.changes = {
                    ...this.changes,
                    [menuId]: { ...state, loading: false, error: result.error.message }
                };
                return;
            }
            this.changes = {
                ...this.changes,
                [menuId]: { ...state, loading: false, error: null, items: result.value }
            };
        });
    }

    private actionDone(menuId: string, error: string | null): void {
        this.actions = { ...this.actions, [menuId]: { busy: false, error } };
    }

    /** Patches the copy's mode from the write result; the patched data, or null. */
    private withCopySyncMode(menuId: string, syncMode: string): MenuCopiesData | null {
        const data = this.data;
        if (!data) {
            return null;
        }
        const changed: MenuCopiesData = {
            ...data,
            copies: data.copies.map(copy => {
                if (copy.menuId !== menuId) {
                    return copy;
                }
                return { ...copy, syncMode };
            })
        };
        this.data = changed;
        return changed;
    }

    private markSyncPending(menuId: string): void {
        const data = this.data;
        if (!data) {
            return;
        }
        this.data = {
            ...data,
            copies: data.copies.map(copy => {
                if (copy.menuId !== menuId) {
                    return copy;
                }
                return { ...copy, syncPending: true };
            })
        };
    }

    private reset(): void {
        this.createForm?.dispose();
        this.createForm = null;
        this.menuId = null;
        this.listener = null;
        this.loading = false;
        this.loadError = null;
        this.data = null;
        this.actions = {};
        this.changes = {};
    }
}

export const LanguageCopiesPresenter = Abstraction.createImplementation({
    implementation: LanguageCopiesPresenterImpl,
    dependencies: [
        GetMenuCopiesUseCase,
        CreateMenuCopyUseCase,
        PreviewMenuCopyUseCase,
        ChangeMenuSyncModeUseCase,
        SyncMenuCopyUseCase,
        GetMenuSourceChangesUseCase,
        NavigationMenuPermissions,
        MenuBuildMessages,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
