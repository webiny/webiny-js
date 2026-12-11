import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { ListMenuSummariesUseCase } from "~/admin/features/ListMenuSummaries/abstractions.js";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions.js";
import { RetryMenuGroupDuplicateUseCase } from "~/admin/features/RetryMenuGroupDuplicate/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { GetCodeChangesUseCase } from "~/admin/features/GetCodeChanges/abstractions.js";
import { CodeChangedText } from "../CodeChangedText.js";
import { LanguageCopiesPresenter } from "../LanguageCopies/abstractions.js";
import type { LanguageCopiesListener } from "../LanguageCopies/abstractions.js";
import { DetachCopyPresenter } from "../Lifecycle/DetachCopy/abstractions.js";
import { DuplicateMenuPresenter } from "../Lifecycle/DuplicateMenu/abstractions.js";
import { MenuListPresenter as Abstraction } from "./abstractions.js";
import type {
    IMenuListPresenter,
    MenuDeleteBlockedCopy,
    MenuDeleteDialogState,
    MenuListExpanded,
    MenuListRow,
    MenuListViewModel,
    MenuRebuildResult
} from "./abstractions.js";
import { MenuSummaryDataSource } from "./MenuSummaryDataSource.js";
import { menuActionState } from "../menuActionState.js";
import type { MenuActionState } from "../menuActionState.js";
import { menuBlockedCopy } from "./menuBlockedCopy.js";
import { menuDeleteBlockedState } from "./menuDeleteBlockedState.js";

/** The build messages update the list; this quiet read only covers a message that never came. */
const BUILD_FALLBACK_MS = 60_000;

/** A build running, or a duplicate still running (a stopped one stays as it is). */
const isRunning = (summary: MenuSummary): boolean =>
    summary.build.building || (summary.duplicating && summary.duplicate?.running !== false);

class MenuListPresenterImpl implements IMenuListPresenter {
    private dataSource: MenuSummaryDataSource | null = null;
    /** Groups with a retry in flight: a second click sends nothing. */
    private retrying = new Set<string>();
    private deleteDialog: MenuDeleteDialogState | null = null;
    private userExpanded: Record<string, boolean> = {};
    /** Context groups the user collapsed; they stay collapsed until expanded again. */
    private collapsed = new Set<string>();
    /** One quiet read at a time while a shown menu is building or duplicating. */
    private refreshTimer: ReturnType<typeof setTimeout> | null = null;
    /** Removes the build message listener; set by `init`, called by `dispose`. */
    private unsubscribe: (() => void) | null = null;
    /** Set by `dispose`, cleared by `init`: a load finishing in between schedules nothing. */
    private disposed = false;
    /** The one-line "Code changed" text; `null` without settings access, a read or a change. */
    private codeChanged: string | null = null;

    constructor(
        private readonly listPresenter: ListPresenter.Interface<MenuListRow>,
        private readonly listMenuSummaries: ListMenuSummariesUseCase.Interface,
        private readonly deleteMenu: DeleteMenuUseCase.Interface,
        private readonly rebuildMenu: RebuildMenuUseCase.Interface,
        private readonly retryMenuGroupDuplicate: RetryMenuGroupDuplicateUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly buildMessages: MenuBuildMessages.Interface,
        private readonly getCodeChanges: GetCodeChangesUseCase.Interface,
        readonly languageCopies: LanguageCopiesPresenter.Interface,
        readonly detach: DetachCopyPresenter.Interface,
        readonly duplicate: DuplicateMenuPresenter.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        makeAutoObservable<
            MenuListPresenterImpl,
            | "dataSource"
            | "listPresenter"
            | "listMenuSummaries"
            | "deleteMenu"
            | "rebuildMenu"
            | "retryMenuGroupDuplicate"
            | "permissions"
            | "buildMessages"
            | "getCodeChanges"
            | "listLanguages"
            | "languageCopies"
            | "detach"
            | "duplicate"
            | "refreshTimer"
            | "retrying"
            | "unsubscribe"
            | "disposed"
        >(this, {
            vm: computed,
            dataSource: observableRef,
            listPresenter: false,
            listMenuSummaries: false,
            deleteMenu: false,
            rebuildMenu: false,
            retryMenuGroupDuplicate: false,
            permissions: false,
            buildMessages: false,
            getCodeChanges: false,
            listLanguages: false,
            languageCopies: false,
            detach: false,
            duplicate: false,
            refreshTimer: false,
            retrying: false,
            unsubscribe: false,
            disposed: false
        });
    }

    get vm(): MenuListViewModel {
        const list = this.listPresenter.vm;
        return {
            list,
            truncated: this.dataSource?.truncated ?? false,
            languageOptions: this.dataSource?.languageOptions ?? [],
            permissions: {
                canRead: this.permissions.canRead("menu"),
                canCreate: this.permissions.canCreate("menu"),
                canDelete: this.permissions.canDelete("menu"),
                canReadSettings: this.permissions.canRead("settings")
            },
            deleteDialog: this.deleteDialog,
            expanded: this.expanded(list.rows),
            codeChanged: this.codeChanged
        };
    }

    get actions(): ListPresenter.Actions {
        return this.listPresenter.actions;
    }

    init(): void {
        this.disposed = false;
        const dataSource = new MenuSummaryDataSource(
            this.listMenuSummaries,
            this.permissions,
            this.listLanguages,
            {
                loadStarted: () => this.clearRefreshTimer(),
                loaded: summaries => this.scheduleRefresh(summaries)
            }
        );
        this.dataSource = dataSource;
        this.unsubscribe?.();
        this.unsubscribe = this.buildMessages.subscribe(groupId => this.buildEnded(groupId));
        this.listPresenter.init({
            dataSource,
            initialSort: { field: "savedOn", direction: "DESC" },
            itemLabel: { singular: "menu", plural: "menus" },
            assistant: {
                view: () => "Navigation menus",
                rowTitle: row => row.title,
                rowId: row => row.id
            }
        });
        this.codeChanged = null;
        // One read per visit, only for those who can open the settings the line points to.
        if (this.permissions.canEdit("settings")) {
            void this.getCodeChanges.execute().then(result => {
                if (this.disposed || result.isFail() || result.value.outdatedMenus <= 0) {
                    return;
                }
                const text = CodeChangedText.from(result.value);
                runInAction(() => {
                    this.codeChanged = text.title();
                });
            });
        }
    }

    dispose(): void {
        this.disposed = true;
        this.clearRefreshTimer();
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.languageCopies.dispose();
        this.detach.dispose();
        this.duplicate.dispose();
        this.listPresenter.dispose();
        this.deleteDialog = null;
        this.userExpanded = {};
        this.collapsed = new Set<string>();
        this.codeChanged = null;
    }

    async refresh(): Promise<void> {
        await this.listPresenter.actions.refresh();
    }

    requestDelete(menuId: string): void {
        const row = this.findRow(menuId);
        if (!row || !row.canDelete) {
            return;
        }
        // The root row carries its own id as `rootMenuId`; it is not its own copy.
        const copies =
            row.summary.isRoot && row.summary.copyCount > 0
                ? this.blockedCopies(
                      (this.dataSource?.summaries ?? [])
                          .filter(summary => !summary.isRoot && summary.rootMenuId === menuId)
                          .map(summary => summary.menuId)
                  )
                : [];
        // No copy loaded or left this session: confirm; the server still answers HAS_COPIES.
        if (copies.length > 0) {
            this.deleteDialog = menuDeleteBlockedState(menuId, row.title, copies);
            return;
        }
        const languageLabel = row.summary.isRoot ? null : row.languageLabel;
        this.deleteDialog = {
            kind: "confirm",
            menuId,
            title: row.title,
            slug: row.slug,
            languageLabel,
            returnTo: null,
            deleting: false,
            error: null
        };
    }

    requestCopyDelete(menuId: string): void {
        const dialog = this.deleteDialog;
        if (!dialog || dialog.kind !== "blocked") {
            return;
        }
        const copy = dialog.copies.find(item => item.menuId === menuId);
        if (!copy || !copy.canDelete) {
            return;
        }
        this.deleteDialog = {
            kind: "confirm",
            menuId,
            title: copy.title,
            slug: this.dataSource?.summaries.find(item => item.menuId === menuId)?.slug ?? "",
            languageLabel: copy.languageLabel || null,
            returnTo: dialog,
            deleting: false,
            error: null
        };
    }

    requestRootDelete(): void {
        const dialog = this.deleteDialog;
        if (!dialog || dialog.kind !== "blocked" || !dialog.canDeleteMenu) {
            return;
        }
        this.deleteDialog = {
            kind: "confirm",
            menuId: dialog.menuId,
            title: dialog.title,
            slug:
                this.dataSource?.summaries.find(item => item.menuId === dialog.menuId)?.slug ?? "",
            languageLabel: null,
            returnTo: null,
            deleting: false,
            error: null
        };
    }

    async confirmDelete(): Promise<void> {
        const dialog = this.deleteDialog;
        if (!dialog || dialog.kind !== "confirm" || dialog.deleting) {
            return;
        }
        this.deleteDialog = { ...dialog, deleting: true, error: null };

        const result = await this.deleteMenu.execute(dialog.menuId);
        if (result.isFail()) {
            const error = result.error;
            runInAction(() => {
                if (error.is("NavigationMenus/Menu/HasCopies")) {
                    const copyIds = error.data?.copyIds;
                    const copies = this.blockedCopies(
                        Array.isArray(copyIds)
                            ? copyIds.filter((id): id is string => typeof id === "string")
                            : []
                    );
                    this.deleteDialog = menuDeleteBlockedState(dialog.menuId, dialog.title, copies);
                    return;
                }
                this.deleteDialog = {
                    ...dialog,
                    deleting: false,
                    error: error.message
                };
            });
            return;
        }

        runInAction(() => {
            this.dataSource?.hide(dialog.menuId);
            const returnTo = dialog.returnTo;
            if (!returnTo) {
                this.deleteDialog = null;
                return;
            }
            const copies = returnTo.copies.filter(copy => copy.menuId !== dialog.menuId);
            this.deleteDialog = menuDeleteBlockedState(returnTo.menuId, returnTo.title, copies);
        });
        await this.listPresenter.actions.refresh();
    }

    closeDeleteDialog(): void {
        const dialog = this.deleteDialog;
        // A copy's confirm returns to the blocked dialog it came from.
        this.deleteDialog = dialog?.kind === "confirm" ? dialog.returnTo : null;
    }

    async rebuild(menuId: string): Promise<MenuRebuildResult> {
        const row = this.findRow(menuId);
        if (!row || !row.canRebuild) {
            return { error: row?.rebuildDisabledReason ?? null };
        }
        const dataSource = this.dataSource;
        const canMark = dataSource && !this.disposed;
        if (canMark) {
            // Marked before the request: its build message can come back before the response,
            // and a mark made after it would drop that message's read.
            runInAction(() => dataSource.markBuilding(row.summary.groupId));
            this.scheduleRefresh(dataSource.summaries);
        }
        const result = await this.rebuildMenu.execute(menuId);
        if (result.isFail()) {
            if (canMark && !this.disposed) {
                // No build started: a read takes the mark back.
                void dataSource.reloadQuietly();
            }
            return { error: result.error.message };
        }
        return { error: null };
    }

    openLanguageCopies(menuId: string): void {
        const listener: LanguageCopiesListener = {
            // The list needs nothing from a read; only a change re-reads it (Decision 5, I1).
            copiesRead: () => undefined,
            copiesChanged: () => {
                if (!this.disposed) {
                    void this.dataSource?.reloadQuietly();
                }
            },
            // A copy detached in the drawer leaves the list's group (A63).
            copyDetached: detachedMenuId => {
                if (!this.disposed) {
                    void this.detached(detachedMenuId);
                }
            },
            hasUnsavedChanges: () => false,
            isSaving: () => false
        };
        this.languageCopies.open({ menuId, listener });
    }

    async retryDuplicate(menuId: string): Promise<MenuRebuildResult> {
        const row = this.findRow(menuId);
        if (!row || !row.canRetryDuplicate) {
            return { error: row?.retryDisabledReason ?? null };
        }
        const groupId = row.summary.groupId;
        if (this.retrying.has(groupId)) {
            return { error: null };
        }
        this.retrying.add(groupId);
        const result = await this.retryMenuGroupDuplicate.execute(groupId);
        this.retrying.delete(groupId);
        if (result.isFail()) {
            return { error: result.error.message };
        }
        const dataSource = this.dataSource;
        if (dataSource && !this.disposed) {
            runInAction(() => dataSource.markDuplicateRunning(row.summary.groupId));
            this.scheduleRefresh(dataSource.summaries);
        }
        return { error: null };
    }

    openDetach(menuId: string, onDetached?: DetachCopyPresenter.DetachedListener): void {
        const dataSource = this.dataSource;
        const summary = dataSource?.summaries.find(item => item.menuId === menuId);
        if (!dataSource || !summary || !this.actionState(summary).canDetach) {
            return;
        }
        const title = summary.title;
        const languageLabel = dataSource.languageLabel(summary.language);
        // The blocked dialog steps aside while Detach is open, and comes back when it closes.
        const dialog = this.deleteDialog;
        const returnTo = dialog?.kind === "blocked" ? dialog : null;
        if (returnTo) {
            this.deleteDialog = null;
        }
        this.detach.open({
            menuId,
            title,
            languageLabel,
            onClosed: detached => {
                if (this.disposed) {
                    return;
                }
                this.deleteDialog = returnTo;
                if (detached) {
                    onDetached?.(title, languageLabel);
                    void this.detached(menuId);
                }
            }
        });
    }

    openDuplicate(menuId: string): void {
        const summary = this.dataSource?.summaries.find(item => item.menuId === menuId);
        if (!summary || !this.actionState(summary).canDuplicate) {
            return;
        }
        this.duplicate.open({ menuId, title: summary.title });
    }

    async detached(menuId: string): Promise<void> {
        const dialog = this.deleteDialog;
        if (dialog?.kind === "blocked") {
            const copies = dialog.copies.filter(copy => copy.menuId !== menuId);
            this.deleteDialog = menuDeleteBlockedState(dialog.menuId, dialog.title, copies);
        }
        await this.dataSource?.reloadQuietly();
    }

    setExpanded(next: MenuListExpanded): void {
        const expanded = next === true ? this.allGroupsExpanded() : next;
        const current = this.expanded(this.listPresenter.vm.rows);
        for (const id of Object.keys(current)) {
            if (!expanded[id]) {
                this.collapsed.add(id);
            }
        }
        for (const id of Object.keys(expanded)) {
            if (expanded[id]) {
                this.collapsed.delete(id);
            }
        }
        this.userExpanded = expanded;
    }

    /** Any tab's build of a shown group ended: one quiet read, whatever this tab showed. */
    private buildEnded(groupId: string): void {
        const dataSource = this.dataSource;
        if (this.disposed || !dataSource?.summaries.some(summary => summary.groupId === groupId)) {
            return;
        }
        void dataSource.reloadQuietly();
    }

    /** After a read: one quiet read in 60 s while a menu is building or duplicating. */
    private scheduleRefresh(summaries: MenuSummary[]): void {
        this.clearRefreshTimer();
        if (this.disposed || !summaries.some(isRunning)) {
            return;
        }
        this.refreshTimer = setTimeout(() => {
            this.refreshTimer = null;
            void this.dataSource?.reloadQuietly();
        }, BUILD_FALLBACK_MS);
    }

    private clearRefreshTimer(): void {
        if (this.refreshTimer !== null) {
            clearTimeout(this.refreshTimer);
            this.refreshTimer = null;
        }
    }

    private allGroupsExpanded(): Record<string, boolean> {
        const expanded: Record<string, boolean> = {};
        for (const row of this.listPresenter.vm.rows) {
            if (row.copies.length > 0) {
                expanded[row.id] = true;
            }
        }
        return expanded;
    }

    private expanded(rows: MenuListRow[]): Record<string, boolean> {
        const expanded: Record<string, boolean> = { ...this.userExpanded };
        for (const row of rows) {
            if (row.context && !this.collapsed.has(row.id)) {
                expanded[row.id] = true;
            }
        }
        return expanded;
    }

    private findRow(menuId: string): MenuListRow | undefined {
        return this.listPresenter.vm.rows
            .flatMap(row => [row, ...row.copies])
            .find(row => row.id === menuId);
    }

    private actionState(summary: MenuSummary): MenuActionState {
        return menuActionState(summary, {
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu")
        });
    }

    private blockedCopies(menuIds: string[]): MenuDeleteBlockedCopy[] {
        const dataSource = this.dataSource;
        const visibleIds = menuIds.filter(menuId => !dataSource?.isHidden(menuId));
        const permissions = {
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu"),
            canDelete: this.permissions.canDelete("menu")
        };
        const copies = visibleIds.map(menuId => {
            const summary = dataSource?.summaries.find(item => item.menuId === menuId);
            let languageLabel = "";
            if (summary && dataSource) {
                languageLabel = dataSource.languageLabel(summary.language);
            }
            return menuBlockedCopy(menuId, summary, languageLabel, permissions);
        });
        return copies.sort((a, b) => a.languageLabel.localeCompare(b.languageLabel));
    }
}

export const MenuListPresenter = Abstraction.createImplementation({
    implementation: MenuListPresenterImpl,
    dependencies: [
        ListPresenter,
        ListMenuSummariesUseCase,
        DeleteMenuUseCase,
        RebuildMenuUseCase,
        RetryMenuGroupDuplicateUseCase,
        NavigationMenuPermissions,
        MenuBuildMessages,
        GetCodeChangesUseCase,
        LanguageCopiesPresenter,
        DetachCopyPresenter,
        DuplicateMenuPresenter,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
