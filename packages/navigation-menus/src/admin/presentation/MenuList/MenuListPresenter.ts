import { makeAutoObservable, computed, observableRef, runInAction } from "mobx";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { ListMenuSummariesUseCase } from "~/admin/features/ListMenuSummaries/abstractions.js";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { LanguageCopiesPresenter } from "../LanguageCopies/abstractions.js";
import type { LanguageCopiesListener } from "../LanguageCopies/abstractions.js";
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

/** The build messages update the list; this quiet read only covers a message that never came. */
const BUILD_FALLBACK_MS = 60_000;

/** A build running, or a duplicate still running (a stopped one stays as it is). */
const isRunning = (summary: MenuSummary): boolean =>
    summary.build.building || (summary.duplicating && summary.duplicate?.running !== false);

class MenuListPresenterImpl implements IMenuListPresenter {
    private dataSource: MenuSummaryDataSource | null = null;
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

    constructor(
        private readonly listPresenter: ListPresenter.Interface<MenuListRow>,
        private readonly listMenuSummaries: ListMenuSummariesUseCase.Interface,
        private readonly deleteMenu: DeleteMenuUseCase.Interface,
        private readonly rebuildMenu: RebuildMenuUseCase.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly buildMessages: MenuBuildMessages.Interface,
        readonly languageCopies: LanguageCopiesPresenter.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {
        makeAutoObservable<
            MenuListPresenterImpl,
            | "dataSource"
            | "listPresenter"
            | "listMenuSummaries"
            | "deleteMenu"
            | "rebuildMenu"
            | "permissions"
            | "buildMessages"
            | "listLanguages"
            | "languageCopies"
            | "refreshTimer"
            | "unsubscribe"
            | "disposed"
        >(this, {
            vm: computed,
            dataSource: observableRef,
            listPresenter: false,
            listMenuSummaries: false,
            deleteMenu: false,
            rebuildMenu: false,
            permissions: false,
            buildMessages: false,
            listLanguages: false,
            languageCopies: false,
            refreshTimer: false,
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
            expanded: this.expanded(list.rows)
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
    }

    dispose(): void {
        this.disposed = true;
        this.clearRefreshTimer();
        this.unsubscribe?.();
        this.unsubscribe = null;
        this.languageCopies.dispose();
        this.listPresenter.dispose();
        this.deleteDialog = null;
        this.userExpanded = {};
        this.collapsed = new Set<string>();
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
            this.deleteDialog = { kind: "blocked", menuId, title: row.title, copies };
            return;
        }
        this.deleteDialog = {
            kind: "confirm",
            menuId,
            title: row.title,
            slug: row.slug,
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
                    this.deleteDialog = {
                        kind: "blocked",
                        menuId: dialog.menuId,
                        title: dialog.title,
                        copies: this.blockedCopies(
                            Array.isArray(copyIds)
                                ? copyIds.filter((id): id is string => typeof id === "string")
                                : []
                        )
                    };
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
            this.deleteDialog = null;
        });
        await this.listPresenter.actions.refresh();
    }

    closeDeleteDialog(): void {
        this.deleteDialog = null;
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
            hasUnsavedChanges: () => false
        };
        this.languageCopies.open({ menuId, listener });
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

    private blockedCopies(menuIds: string[]): MenuDeleteBlockedCopy[] {
        const dataSource = this.dataSource;
        const visibleIds = menuIds.filter(menuId => !dataSource?.isHidden(menuId));
        const copies = visibleIds.map(menuId => {
            const summary = dataSource?.summaries.find(item => item.menuId === menuId);
            if (!summary || !dataSource) {
                return { menuId, title: menuId, languageLabel: "" };
            }
            return {
                menuId,
                title: summary.title,
                languageLabel: dataSource.languageLabel(summary.language)
            };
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
        NavigationMenuPermissions,
        MenuBuildMessages,
        LanguageCopiesPresenter,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
