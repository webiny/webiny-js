import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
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
import { DetachCopyPresenter } from "../Lifecycle/DetachCopy/abstractions.js";
import type { MenuLanguageOption } from "../MenuList/abstractions.js";
import { SHARED_REASONS } from "../sharedReasons.js";
import { LanguageCopiesPresenter as Abstraction } from "./abstractions.js";
import type { CopyLineVm } from "./abstractions.js";
import type { CopyRootVm } from "./abstractions.js";
import type { ILanguageCopiesPresenter } from "./abstractions.js";
import type { LanguageCopiesListener } from "./abstractions.js";
import type { LanguageCopiesOpenInput } from "./abstractions.js";
import type { LanguageCopiesVm } from "./abstractions.js";
import { CopyLine } from "./CopyLine.js";
import type { CopyLineAction } from "./CopyLine.js";
import type { SourceChangesState } from "./CopyLine.js";
import { CreateCopyForm } from "./CreateCopyForm.js";
import type { CreateCopyLanguages } from "./CreateCopyForm.js";

const ANY_LANGUAGE_LABEL = "Any language";

const IDLE: CopyLineAction = { busy: false, syncing: false, error: null };

/**
 * A successful write of one copy, kept until a read answers: a read that started before the
 * write (its seq is not above `seq`) still carries the old values, so the patch is applied to it.
 */
interface CopyWritePatch {
    seq: number;
    syncMode: string | null;
    syncPending: boolean;
}

/**
 * The language copies drawer, shown by the menu list and the editor. Runs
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
    /** Set on every applied copies answer: a changes read requested before it is dropped. */
    private answerSeq = 0;
    private languagesRequested = false;
    private languagesLoading = false;
    private languagesFailed = false;
    private patches: Record<string, CopyWritePatch> = {};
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
        public readonly detach: DetachCopyPresenter.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        makeAutoObservable<
            LanguageCopiesPresenterImpl,
            | "listener"
            | "data"
            | "languages"
            | "session"
            | "readSeq"
            | "answerSeq"
            | "patches"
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
            answerSeq: false,
            patches: false,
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
            detach: false,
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
            createDisabledReason: this.createDisabledReason(),
            create: form ? form.toVm(this.createLanguages()) : null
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
        const option = line?.syncModeSelectOptions.find(item => item.value === syncMode);
        if (
            !line ||
            !option ||
            option.disabled ||
            line.blockedSyncModes.includes(syncMode) ||
            line.syncModeDisabled
        ) {
            return;
        }
        const session = this.session;
        this.actions = { ...this.actions, [menuId]: { busy: true, syncing: false, error: null } };
        const result = await this.changeMenuSyncMode.execute(menuId, syncMode);
        if (session !== this.session) {
            return;
        }
        if (result.isFail()) {
            this.actionDone(menuId, result.error.message);
            return;
        }
        const changed = this.patchCopy(menuId, result.value.syncMode ?? syncMode, false);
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
        this.actions = { ...this.actions, [menuId]: { busy: true, syncing: true, error: null } };
        const result = await this.syncMenuCopy.execute(menuId);
        if (session !== this.session) {
            return;
        }
        if (result.isFail()) {
            this.actionDone(menuId, result.error.message);
            return;
        }
        this.patchCopy(menuId, null, true);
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

    openDetach(menuId: string, onDetached?: DetachCopyPresenter.DetachedListener): void {
        const copy = this.data?.copies.find(item => item.menuId === menuId);
        const line = this.lines().find(item => item.menuId === menuId);
        if (!copy || !line?.canDetach) {
            return;
        }
        const session = this.session;
        const listener = this.listener;
        const title = copy.title;
        const languageLabel = line.languageLabel;
        this.detach.open({
            menuId,
            title,
            languageLabel,
            onClosed: detached => {
                if (!detached) {
                    return;
                }
                onDetached?.(title, languageLabel);
                void this.copyDetached(menuId, session, listener);
            }
        });
    }

    openCreate(): void {
        const data = this.data;
        if (!this.isOpen || !data || this.createDisabledReason() !== null) {
            return;
        }
        this.createForm?.dispose();
        this.createForm = new CreateCopyForm(this.previewMenuCopy, this.createMenuCopy, {
            rootMenuId: data.rootMenuId,
            canPublish: this.permissions.canPublish("menu")
        });
        // After a failed read the dialog tries again; a read that loaded runs no second time.
        void this.loadLanguages();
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
        if (!form || this.createDisabledReason() !== null) {
            return null;
        }
        const session = this.session;
        const menuId = await form.submit();
        if (menuId === null || session !== this.session) {
            return menuId;
        }
        // A newer dialog opened meanwhile stays open.
        if (this.createForm === form) {
            this.closeCreate();
        }
        const data = await this.read(false);
        const changed = data ?? this.data;
        if (changed && session === this.session) {
            this.listener?.copiesChanged(changed);
        }
        return menuId;
    }

    dispose(): void {
        this.detach.dispose();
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

    // The host's save blocks the drawer too: it portals out of the editor's inert content.
    private createDisabledReason(): string | null {
        if (!this.permissions.canCreate("menu")) {
            return SHARED_REASONS.notAllowedToCreate;
        }
        if (this.listener?.isSaving()) {
            return SHARED_REASONS.saving;
        }
        return null;
    }

    private lines(): CopyLineVm[] {
        const data = this.data;
        if (!data) {
            return [];
        }
        const listener = this.listener;
        const saving = listener?.isSaving() ?? false;
        const permissions = {
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu"),
            canDelete: this.permissions.canDelete("menu"),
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
                saving,
                action: this.actions[copy.menuId] ?? IDLE,
                changes: this.changes[copy.menuId] ?? null
            }).toVm()
        );
        return lines.sort((a, b) => a.languageLabel.localeCompare(b.languageLabel));
    }

    private createLanguages(): CreateCopyLanguages {
        return {
            options: this.createLanguageOptions(),
            loading: this.languagesLoading,
            failed: this.languagesFailed
        };
    }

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
        const data = runInAction(() => {
            const patched = this.withPatches(result.value, seq);
            this.patches = {};
            this.loading = false;
            this.loadError = null;
            this.data = patched;
            // A sync may have changed them: the items close and load again on request.
            this.changes = {};
            this.answerSeq++;
            return patched;
        });
        this.listener?.copiesRead(data);
        return data;
    }

    /**
     * The detached copy leaves the group: one read shows it gone, then the host hears of it. The
     * host is told even when the drawer closed meanwhile: the detach happened.
     */
    private async copyDetached(
        menuId: string,
        session: number,
        listener: LanguageCopiesListener | null
    ): Promise<void> {
        if (session === this.session) {
            await this.read(false);
        }
        listener?.copyDetached(menuId);
    }

    private buildEnded(groupId: string): void {
        // The group id is the root's menu id.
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
        this.languagesLoading = true;
        this.languagesFailed = false;
        const result = await this.listLanguages.execute();
        runInAction(() => {
            this.languagesLoading = false;
            // A failed read leaves the codes as labels; the next create dialog reads again.
            if (result.isFail()) {
                this.languagesRequested = false;
                this.languagesFailed = true;
                return;
            }
            this.languages = result.value;
        });
    }

    private async loadChanges(menuId: string): Promise<void> {
        const session = this.session;
        const answerSeq = this.answerSeq;
        const result = await this.getMenuSourceChanges.execute(menuId);
        const state = this.changes[menuId];
        if (session !== this.session || answerSeq !== this.answerSeq || !state) {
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
        this.actions = { ...this.actions, [menuId]: { busy: false, syncing: false, error } };
    }

    /** Keeps a successful write and applies it to the shown copies; the patched data, or null. */
    private patchCopy(
        menuId: string,
        syncMode: string | null,
        syncPending: boolean
    ): MenuCopiesData | null {
        const previous = this.patches[menuId];
        this.patches = {
            ...this.patches,
            [menuId]: {
                seq: this.readSeq,
                syncMode: syncMode ?? previous?.syncMode ?? null,
                syncPending: syncPending || (previous?.syncPending ?? false)
            }
        };
        const data = this.data;
        if (!data) {
            return null;
        }
        const changed = this.withPatches(data, 0);
        this.data = changed;
        return changed;
    }

    /** The copies with the writes a read of `seq` started too early to carry. */
    private withPatches(data: MenuCopiesData, seq: number): MenuCopiesData {
        return {
            ...data,
            copies: data.copies.map(copy => {
                const patch = this.patches[copy.menuId];
                if (!patch || patch.seq < seq) {
                    return copy;
                }
                return {
                    ...copy,
                    syncMode: patch.syncMode ?? copy.syncMode,
                    syncPending: patch.syncPending || copy.syncPending
                };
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
        this.patches = {};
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
        DetachCopyPresenter,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
