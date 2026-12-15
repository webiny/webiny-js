import { makeAutoObservable } from "mobx";
import { computed } from "mobx";
import { observableRef } from "mobx";
import { runInAction } from "mobx";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { ListMenuSummariesUseCase } from "~/admin/features/ListMenuSummaries/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { RetryMenuGroupDuplicateUseCase } from "~/admin/features/RetryMenuGroupDuplicate/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { GetCodeChangesUseCase } from "~/admin/features/GetCodeChanges/abstractions/index.js";
import { CodeChangedText } from "~/admin/presentation/CodeChangedText.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/abstractions.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/abstractions.js";
import { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import type { MenuDeleteBlockedCopy } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";
import { BlockedCopy } from "~/admin/presentation/Lifecycle/DeleteMenu/BlockedCopy.js";
import { MenuListPresenter as Abstraction } from "./abstractions.js";
import type { MenuListExpanded } from "./abstractions.js";
import type { MenuListRow } from "./abstractions.js";
import type { MenuListViewModel } from "./abstractions.js";
import type { MenuRebuildResult } from "./abstractions.js";
import { MenuSummaryDataSource } from "./MenuSummaryDataSource.js";
import { MenuActionState } from "~/admin/domain/MenuActionState.js";

/** The build messages update the list; this quiet read only covers a message that never came. */
const BUILD_FALLBACK_MS = 60_000;

class MenuListPresenterImpl implements Abstraction.Interface {
    private dataSource: MenuSummaryDataSource | null = null;
    /** Groups with a retry in flight: a second click sends nothing. */
    private retrying = new Set<string>();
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
    /** The delete dialogs' presenter; `delete` can't be a parameter property. */
    readonly delete: DeleteMenuPresenter.Interface;

    constructor(
        private readonly listPresenter: ListPresenter.Interface<MenuListRow>,
        private readonly listMenuSummaries: ListMenuSummariesUseCase.Interface,
        private readonly rebuildMenu: RebuildMenuUseCase.Interface,
        private readonly retryMenuGroupDuplicate: RetryMenuGroupDuplicateUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly buildMessages: MenuBuildMessages.Interface,
        private readonly getCodeChanges: GetCodeChangesUseCase.Interface,
        readonly languageCopies: LanguageCopiesPresenter.Interface,
        readonly detach: DetachCopyPresenter.Interface,
        readonly duplicate: DuplicateMenuPresenter.Interface,
        deletePresenter: DeleteMenuPresenter.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        this.delete = deletePresenter;
        makeAutoObservable<
            MenuListPresenterImpl,
            | "dataSource"
            | "listPresenter"
            | "listMenuSummaries"
            | "rebuildMenu"
            | "retryMenuGroupDuplicate"
            | "permissions"
            | "buildMessages"
            | "getCodeChanges"
            | "listLanguages"
            | "languageCopies"
            | "detach"
            | "duplicate"
            | "delete"
            | "refreshTimer"
            | "retrying"
            | "unsubscribe"
            | "disposed"
        >(this, {
            vm: computed,
            dataSource: observableRef,
            listPresenter: false,
            listMenuSummaries: false,
            rebuildMenu: false,
            retryMenuGroupDuplicate: false,
            permissions: false,
            buildMessages: false,
            getCodeChanges: false,
            listLanguages: false,
            languageCopies: false,
            detach: false,
            duplicate: false,
            delete: false,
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
        this.delete.dispose();
        this.listPresenter.dispose();
        this.userExpanded = {};
        this.collapsed = new Set<string>();
        this.codeChanged = null;
    }

    async refresh(): Promise<void> {
        await this.listPresenter.actions.refresh();
    }

    requestDelete(menuId: string, onDeleted?: DeleteMenuPresenter.DeletedListener): void {
        const row = this.findRow(menuId);
        const summary = this.dataSource?.summary(menuId);
        if (!row || !summary || !row.canDelete) {
            return;
        }
        // The root row carries its own id as `rootMenuId`; it is not its own copy.
        let copies: MenuDeleteBlockedCopy[] = [];
        if (row.isRoot && summary.copyCount > 0) {
            const copyIds: string[] = [];
            for (const item of this.dataSource?.summaries ?? []) {
                if (!item.isRoot && item.rootMenuId === menuId) {
                    copyIds.push(item.menuId);
                }
            }
            copies = this.blockedCopies(copyIds);
        }
        let languageLabel: string | null = null;
        if (!row.isRoot) {
            languageLabel = row.languageLabel;
        }
        this.delete.open({
            menuId,
            title: row.title,
            slug: row.slug,
            languageLabel,
            copies,
            onDeleted: deleted => {
                onDeleted?.(deleted);
                if (this.disposed) {
                    return;
                }
                runInAction(() => this.dataSource?.hide(deleted.menuId));
                void this.listPresenter.actions.refresh();
            },
            // A HasCopies answer: the server's ids, from the summaries the list loaded.
            resolveCopies: copyIds => this.blockedCopies(copyIds)
        });
    }

    async rebuild(menuId: string): Promise<MenuRebuildResult> {
        const row = this.findRow(menuId);
        const dataSource = this.dataSource;
        const summary = dataSource?.summary(menuId);
        if (!row || !summary || !row.canRebuild) {
            return { error: row?.rebuildDisabledReason ?? null };
        }
        const groupId = summary.groupId;
        const canMark = dataSource && !this.disposed;
        if (canMark) {
            /*
             * Marked before the request: its build message can come back before the response,
             * and a mark made after it would drop that message's read.
             */
            runInAction(() => dataSource.markBuilding(groupId));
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
        const listener: LanguageCopiesPresenter.Listener = {
            // The list needs nothing from a read; only a change re-reads it.
            copiesRead: () => undefined,
            copiesChanged: () => {
                if (!this.disposed) {
                    void this.dataSource?.reloadQuietly();
                }
            },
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
        const summary = this.dataSource?.summary(menuId);
        if (!row || !summary || !row.canRetryDuplicate) {
            return { error: row?.retryDisabledReason ?? null };
        }
        const groupId = summary.groupId;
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
            runInAction(() => dataSource.markDuplicateRunning(groupId));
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
        this.detach.open({
            menuId,
            title,
            languageLabel,
            onClosed: detached => {
                if (this.disposed) {
                    return;
                }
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
        this.delete.copyDetached(menuId);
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
        if (this.disposed || !summaries.some(summary => MenuListPresenterImpl.isRunning(summary))) {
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
        return MenuActionState.from(summary, {
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu"),
            canDelete: this.permissions.canDelete("menu")
        });
    }

    /**
     * The blocked dialog's lines of these copies, without those deleted this session: a loaded copy
     * from its summary, any other with its menu id only. The delete presenter sorts them.
     */
    private blockedCopies(menuIds: string[]): MenuDeleteBlockedCopy[] {
        const dataSource = this.dataSource;
        const permissions = {
            canCreate: this.permissions.canCreate("menu"),
            canEdit: this.permissions.canEdit("menu"),
            canDelete: this.permissions.canDelete("menu")
        };
        const copies: MenuDeleteBlockedCopy[] = [];
        for (const menuId of menuIds) {
            if (dataSource?.isHidden(menuId)) {
                continue;
            }
            const summary = dataSource?.summaries.find(item => item.menuId === menuId);
            if (!summary || !dataSource) {
                const unknown = BlockedCopy.unknown(menuId, permissions);
                copies.push(unknown.toCopy());
                continue;
            }
            const languageLabel = dataSource.languageLabel(summary.language);
            const copy = BlockedCopy.fromSummary(summary, { languageLabel, permissions });
            copies.push(copy.toCopy());
        }
        return copies;
    }

    /** A build running, or a duplicate still running (a stopped one stays as it is). */
    private static isRunning(summary: MenuSummary): boolean {
        return (
            summary.build.building || (summary.duplicating && summary.duplicate?.running !== false)
        );
    }
}

export const MenuListPresenter = Abstraction.createImplementation({
    implementation: MenuListPresenterImpl,
    dependencies: [
        ListPresenter,
        ListMenuSummariesUseCase,
        RebuildMenuUseCase,
        RetryMenuGroupDuplicateUseCase,
        NavigationMenuPermissions,
        MenuBuildMessages,
        GetCodeChangesUseCase,
        LanguageCopiesPresenter,
        DetachCopyPresenter,
        DuplicateMenuPresenter,
        DeleteMenuPresenter,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
