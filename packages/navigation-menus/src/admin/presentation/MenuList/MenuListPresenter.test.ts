// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError, Result } from "@webiny/feature/admin";
import { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/ListPresenter.js";
import { AssistantPageContext } from "@webiny/app-admin/features/assistantPageContext/abstractions.js";
import { AssistantPageContext as AssistantPageContextImpl } from "@webiny/app-admin/features/assistantPageContext/AssistantPageContext.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { MenuSummary, MenuSummaryList } from "~/admin/domain/MenuSummary.js";
import { NavigationMenuHasCopiesError } from "~/admin/domain/errors.js";
import { ListMenuSummariesUseCase } from "~/admin/features/ListMenuSummaries/abstractions.js";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions.js";
import { LanguageCopiesPresenter } from "../LanguageCopies/LanguageCopiesPresenter.js";
import { MenuListPresenter as Abstraction, NO_LANGUAGE_FILTER } from "./abstractions.js";
import type { MenuListRow } from "./abstractions.js";
import { MenuListPresenter } from "./MenuListPresenter.js";

interface ISummaryOverrides extends Partial<MenuSummary> {}

interface ISetupOptions {
    summaries?: MenuSummary[];
    truncated?: boolean;
    languages?: LanguageDto[] | Error | null;
    canDelete?: boolean;
    canEdit?: boolean;
}

interface IRowShape {
    id: string;
    context: boolean;
    copies: string[];
}

const createSummary = (overrides: ISummaryOverrides = {}): MenuSummary => ({
    menuId: "menu",
    title: "Menu",
    language: null,
    status: "draft",
    version: 1,
    savedOn: "2026-12-01T10:00:00.000Z",
    savedBy: { id: "user-1", displayName: "Jane", type: "admin" },
    modifiedBySync: false,
    groupId: "",
    slug: "menu",
    isRoot: true,
    rootMenuId: null,
    copyCount: 0,
    syncMode: null,
    publishedRevisionId: null,
    changesPending: false,
    slugConflict: false,
    duplicating: false,
    duplicate: null,
    build: { building: false, builtAt: null, error: null, failedLanguages: 0, languages: 1 },
    issues: { broken: 0, urlNotBuilt: 0, unknownType: 0, queryInvalid: 0 },
    translation: null,
    syncError: null,
    needsAttention: false,
    ...overrides
});

const footer = createSummary({
    menuId: "footer",
    title: "Footer",
    slug: "footer",
    savedOn: "2026-12-03T10:00:00.000Z"
});
const header = createSummary({
    menuId: "header",
    title: "Header",
    slug: "header",
    status: "unpublished",
    savedOn: "2026-12-01T10:00:00.000Z"
});
const main = createSummary({
    menuId: "main",
    title: "Main menu",
    slug: "main",
    language: "en-US",
    status: "published",
    groupId: "group-main",
    rootMenuId: "main",
    copyCount: 2,
    savedOn: "2026-12-04T10:00:00.000Z"
});
const mainDe = createSummary({
    menuId: "main-de",
    title: "Hauptmenü",
    slug: "main",
    language: "de-DE",
    status: "draft",
    publishedRevisionId: "main-de#0001",
    changesPending: true,
    groupId: "group-main",
    isRoot: false,
    rootMenuId: "main",
    modifiedBySync: true
});
const mainFr = createSummary({
    menuId: "main-fr",
    title: "Menu principal",
    slug: "main",
    language: "fr-FR",
    status: "draft",
    groupId: "group-main",
    isRoot: false,
    rootMenuId: "main",
    needsAttention: true
});
const sidebar = createSummary({
    menuId: "sidebar",
    title: "Sidebar",
    slug: "sidebar",
    language: "en-US",
    status: "published",
    slugConflict: true,
    needsAttention: true,
    savedOn: "2026-12-02T10:00:00.000Z"
});

const SUMMARIES = [mainFr, sidebar, footer, mainDe, header, main];

const LANGUAGES: LanguageDto[] = [
    { id: "1", code: "en-US", name: "English" },
    { id: "2", code: "de-DE", name: "German" },
    { id: "3", code: "fr-FR", name: "French" }
];

const COPIES: MenuCopiesData = {
    rootMenuId: "main",
    root: { menuId: "main", title: "Main menu", language: "en-US", status: "published" },
    copies: [
        {
            menuId: "main-de",
            title: "Hauptmenü",
            language: "de-DE",
            status: "draft",
            syncMode: "publish",
            sourceHasChanges: false,
            syncPending: false,
            syncRecommended: false,
            publishPending: false,
            flags: { nodes: 0, translated: 0, needsTranslation: 0, missingTranslation: 0 },
            syncError: null
        }
    ]
};

const shape = (rows: MenuListRow[]): IRowShape[] =>
    rows.map(row => ({
        id: row.id,
        context: row.context,
        copies: row.copies.map(copy => copy.id)
    }));

describe("MenuListPresenter", () => {
    let presenter: Abstraction.Interface;
    let pageContext: AssistantPageContext.Interface;
    let listMenuSummaries: Mock;
    let listLanguages: Mock;
    let deleteMenu: Mock;
    let rebuildMenu: Mock;
    let getMenuCopies: Mock;
    let buildMessages: MenuBuildMessagesAbstraction.Interface;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        const list: MenuSummaryList = {
            items: options.summaries ?? SUMMARIES,
            truncated: options.truncated ?? false
        };
        listMenuSummaries = vi.fn(async () => Result.ok(list));
        container.registerInstance(ListMenuSummariesUseCase, {
            execute: listMenuSummaries
        } as unknown as ListMenuSummariesUseCase.Interface);

        deleteMenu = vi.fn(async () => Result.ok(undefined));
        container.registerInstance(DeleteMenuUseCase, {
            execute: deleteMenu
        } as unknown as DeleteMenuUseCase.Interface);

        rebuildMenu = vi.fn(async () => Result.ok(true));
        container.registerInstance(RebuildMenuUseCase, {
            execute: rebuildMenu
        } as unknown as RebuildMenuUseCase.Interface);

        getMenuCopies = vi.fn(async () => Result.ok(COPIES));
        container.registerInstance(GetMenuCopiesUseCase, {
            execute: getMenuCopies
        } as unknown as GetMenuCopiesUseCase.Interface);
        container.registerInstance(ChangeMenuSyncModeUseCase, {
            execute: vi.fn(async (_id: string, syncMode: string) =>
                Result.ok({ menuId: "main-de", groupId: "main", source: "main", syncMode })
            )
        } as unknown as ChangeMenuSyncModeUseCase.Interface);
        container.registerInstance(CreateMenuCopyUseCase, {
            execute: vi.fn(async () =>
                Result.ok({ menu: { menuId: "main-it" }, token: {}, warnings: [] })
            )
        } as unknown as CreateMenuCopyUseCase.Interface);
        container.registerInstance(PreviewMenuCopyUseCase, {
            execute: vi.fn(async () =>
                Result.ok({
                    nodes: 1,
                    mapped: 1,
                    missingTranslation: 0,
                    needsTranslation: 0,
                    languageTaken: false
                })
            )
        } as unknown as PreviewMenuCopyUseCase.Interface);
        container.registerInstance(SyncMenuCopyUseCase, {
            execute: vi.fn(async () => Result.ok(undefined))
        } as unknown as SyncMenuCopyUseCase.Interface);
        container.registerInstance(GetMenuSourceChangesUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as GetMenuSourceChangesUseCase.Interface);

        const languages = options.languages === undefined ? LANGUAGES : options.languages;
        listLanguages = vi.fn(async () => {
            if (languages instanceof Error) {
                return Result.fail(new DomainError({ message: languages.message }));
            }
            return Result.ok(languages);
        });
        if (languages !== null) {
            container.registerInstance(ListLanguagesUseCase, {
                execute: listLanguages
            } as unknown as ListLanguagesUseCase.Interface);
        }

        const canDelete = options.canDelete ?? true;
        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
            canCreate: vi.fn(() => true),
            canEdit: vi.fn(() => options.canEdit ?? true),
            canDelete: vi.fn(() => canDelete),
            canPublish: vi.fn(() => true)
        } as unknown as NavigationMenuPermissions.Interface);

        container.register(LanguageCopiesPresenter);
        container.register(MenuBuildMessages).inSingletonScope();
        container.register(AssistantPageContextImpl).inSingletonScope();
        container.register(ListPresenter);
        container.register(MenuListPresenter).inSingletonScope();

        buildMessages = container.resolve(MenuBuildMessagesAbstraction);
        presenter = container.resolve(Abstraction);
        pageContext = container.resolve(AssistantPageContext);
        presenter.init();
        await waitForLoad();
    };

    const waitForLoad = async (): Promise<void> => {
        await vi.waitFor(() => {
            expect(presenter.vm.list.appliedQuery).not.toBeNull();
            expect(presenter.vm.list.pagination.loading).toBe(false);
        });
    };

    const settle = async (): Promise<void> => {
        await new Promise(resolve => setTimeout(resolve, 0));
        await waitForLoad();
    };

    const rowById = (id: string): MenuListRow => {
        const rows = presenter.vm.list.rows.flatMap(row => [row, ...row.copies]);
        const row = rows.find(item => item.id === id);
        if (!row) {
            throw new Error(`Row ${id} not found.`);
        }
        return row;
    };

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe("grouping", () => {
        it("groups copies under their original, sorted by language label, newest saved first", async () => {
            await setup();

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: false, copies: ["main-fr", "main-de"] },
                { id: "footer", context: false, copies: [] },
                { id: "sidebar", context: false, copies: [] },
                { id: "header", context: false, copies: [] }
            ]);
            expect(presenter.vm.list.pagination.totalCount).toBe(4);
            expect(presenter.vm.list.sort).toEqual({ field: "savedOn", direction: "DESC" });
            expect(presenter.vm.expanded).toEqual({});
        });

        it("lists a copy whose original is not loaded as a top-level row", async () => {
            const orphan = createSummary({
                menuId: "orphan-de",
                title: "Verwaist",
                slug: "gone",
                language: "de-DE",
                groupId: "group-gone",
                isRoot: false,
                rootMenuId: "gone"
            });
            await setup({ summaries: [footer, orphan] });

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "footer", context: false, copies: [] },
                { id: "orphan-de", context: false, copies: [] }
            ]);
            expect(presenter.vm.list.pagination.totalCount).toBe(2);
        });

        it("builds the row states", async () => {
            await setup();

            const row = rowById("main-de");
            expect(row.languageLabel).toBe("German");
            expect(row.status).toBe("changesPending");
            expect(row.translation).toEqual({ kind: "upToDate" });
            expect(row.modified).toEqual({
                bySync: true,
                name: "Jane",
                savedOn: "2026-12-01T10:00:00.000Z"
            });
            expect(row.canOpen).toBe(true);
            expect(row.canDelete).toBe(true);
            expect(row.deleteDisabledReason).toBeNull();
            expect(rowById("footer").languageLabel).toBe("Any language");
            expect(rowById("main").needsAttention).toBe(false);
            expect(rowById("main-fr").needsAttention).toBe(true);
        });

        it("reads the language names once and keeps codes when they fail or are not available", async () => {
            await setup({ languages: new Error("No languages.") });
            expect(rowById("main-de").languageLabel).toBe("de-DE");
            expect(presenter.vm.list.rows[0].copies.map(copy => copy.id)).toEqual([
                "main-de",
                "main-fr"
            ]);

            await setup({ languages: null });
            expect(rowById("main-fr").languageLabel).toBe("fr-FR");
            expect(presenter.vm.languageOptions).toEqual([
                { code: "de-DE", label: "de-DE" },
                { code: "en-US", label: "en-US" },
                { code: "fr-FR", label: "fr-FR" },
                { code: NO_LANGUAGE_FILTER, label: "No language" }
            ]);

            await setup();
            await presenter.refresh();
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            expect(listLanguages).toHaveBeenCalledTimes(1);
        });

        it("offers the codes menus use that the language list lacks, after the known ones", async () => {
            await setup({ languages: [] });
            expect(presenter.vm.languageOptions).toEqual([
                { code: "de-DE", label: "de-DE" },
                { code: "en-US", label: "en-US" },
                { code: "fr-FR", label: "fr-FR" },
                { code: NO_LANGUAGE_FILTER, label: "No language" }
            ]);

            await setup({ languages: [LANGUAGES[1]] });
            expect(presenter.vm.languageOptions).toEqual([
                { code: "de-DE", label: "German" },
                { code: "en-US", label: "en-US" },
                { code: "fr-FR", label: "fr-FR" },
                { code: NO_LANGUAGE_FILTER, label: "No language" }
            ]);
        });

        it("passes the truncation flag through", async () => {
            await setup({ truncated: true });
            expect(presenter.vm.truncated).toBe(true);
        });
    });

    describe("filters", () => {
        it("counts unpublished as draft and keeps an original as context for a copy match", async () => {
            await setup();
            presenter.actions.filter.set("status", "draft");
            await settle();

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: true, copies: ["main-fr"] },
                { id: "footer", context: false, copies: [] },
                { id: "header", context: false, copies: [] }
            ]);
            expect(presenter.vm.expanded).toEqual({ main: true });
        });

        it("filters published menus without pending changes, a slug conflict included", async () => {
            await setup();
            presenter.actions.filter.set("status", "published");
            await settle();

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: false, copies: [] },
                { id: "sidebar", context: false, copies: [] }
            ]);
            expect(rowById("sidebar").status).toBe("identifierInUse");
            expect(presenter.vm.expanded).toEqual({});
        });

        it("keeps a duplicating menu in its lifecycle filter", async () => {
            const duplicating = createSummary({
                menuId: "copying",
                title: "Copying",
                status: "published",
                duplicating: true,
                duplicate: { created: 1, total: 3, running: true }
            });
            await setup({ summaries: [footer, duplicating] });
            presenter.actions.filter.set("status", "published");
            await settle();
            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "copying", context: false, copies: [] }
            ]);

            presenter.actions.filter.set("status", "draft");
            await settle();
            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "footer", context: false, copies: [] }
            ]);
        });

        it("loads again on a filter change after a failed refresh", async () => {
            await setup();
            listMenuSummaries.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Network down." }))
            );
            await presenter.refresh();
            expect(presenter.vm.list.error?.message).toBe("Network down.");

            presenter.actions.filter.set("status", "draft");
            await settle();
            await vi.waitFor(() => expect(presenter.vm.list.rows).toHaveLength(3));
            expect(listMenuSummaries).toHaveBeenCalledTimes(3);
        });

        it("keeps a menu with pending changes (draft status, published revision) out of Draft", async () => {
            const pending = createSummary({
                menuId: "pending",
                title: "Pending",
                slug: "pending",
                status: "draft",
                publishedRevisionId: "pending#0001",
                changesPending: true
            });
            await setup({ summaries: [footer, pending] });
            presenter.actions.filter.set("status", "draft");
            await settle();
            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "footer", context: false, copies: [] }
            ]);

            presenter.actions.filter.set("status", "changesPending");
            await settle();
            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "pending", context: false, copies: [] }
            ]);
        });

        it("filters changes pending through a copy and hides the other copies", async () => {
            await setup();
            presenter.actions.filter.set("status", "changesPending");
            await settle();

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: true, copies: ["main-de"] }
            ]);
            expect(presenter.vm.expanded).toEqual({ main: true });
        });

        it("filters menus that need attention", async () => {
            await setup();
            presenter.actions.filter.set("status", "needsAttention");
            await settle();

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: true, copies: ["main-fr"] },
                { id: "sidebar", context: false, copies: [] }
            ]);
        });

        it("counts a failed language of the group as attention on the original", async () => {
            const failing = createSummary({
                ...main,
                build: {
                    building: false,
                    builtAt: null,
                    error: null,
                    failedLanguages: 1,
                    languages: 3
                }
            });
            await setup({ summaries: [failing, mainDe, mainFr] });
            presenter.actions.filter.set("status", "needsAttention");
            await settle();

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: false, copies: ["main-fr"] }
            ]);
            expect(rowById("main").needsAttention).toBe(true);
            expect(rowById("main").groupBuildFailures).toEqual({ failed: 1, total: 3 });
        });

        it("filters by language, keeping groups with a member in it", async () => {
            await setup();
            presenter.actions.filter.set("language", "de-DE");
            await settle();

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: true, copies: ["main-de"] }
            ]);

            presenter.actions.filter.set("language", "en-US");
            await settle();
            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: false, copies: [] },
                { id: "sidebar", context: false, copies: [] }
            ]);
        });

        it("keeps only language-less menus under No language, the last option", async () => {
            await setup();
            expect(presenter.vm.languageOptions).toEqual([
                { code: "en-US", label: "English" },
                { code: "de-DE", label: "German" },
                { code: "fr-FR", label: "French" },
                { code: NO_LANGUAGE_FILTER, label: "No language" }
            ]);

            presenter.actions.filter.set("language", NO_LANGUAGE_FILTER);
            await settle();
            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "footer", context: false, copies: [] },
                { id: "header", context: false, copies: [] }
            ]);
        });

        it("combines status and language filters", async () => {
            await setup();
            presenter.actions.filter.set("status", "draft");
            presenter.actions.filter.set("language", "fr-FR");
            await settle();

            expect(shape(presenter.vm.list.rows)).toEqual([
                { id: "main", context: true, copies: ["main-fr"] }
            ]);
        });

        it("clears the status key for all, so the list is not empty with filters", async () => {
            await setup({ summaries: [] });
            expect(presenter.vm.list.empty).toBe(true);
            expect(presenter.vm.list.emptyWithFilters).toBe(false);

            presenter.actions.filter.set("status", "draft");
            await settle();
            expect(presenter.vm.list.emptyWithFilters).toBe(true);

            presenter.actions.filter.clear("status");
            await settle();
            expect(presenter.vm.list.filters).toEqual({});
            expect(presenter.vm.list.empty).toBe(true);
            expect(presenter.vm.list.emptyWithFilters).toBe(false);
        });

        it("reports empty with filters when a filter matches nothing", async () => {
            await setup();
            presenter.actions.filter.set("language", "it-IT");
            await settle();

            expect(presenter.vm.list.rows).toEqual([]);
            expect(presenter.vm.list.empty).toBe(true);
            expect(presenter.vm.list.emptyWithFilters).toBe(true);
        });

        it("treats status all as no filter", async () => {
            await setup();
            presenter.actions.filter.set("status", "all");
            await settle();

            expect(presenter.vm.list.rows).toHaveLength(4);
        });
    });

    describe("search, sort and loads", () => {
        it("keeps the whole group when a copy's title matches", async () => {
            await setup();
            presenter.actions.search.set("HAUPT");
            await vi.waitFor(() => {
                expect(shape(presenter.vm.list.rows)).toEqual([
                    { id: "main", context: false, copies: ["main-fr", "main-de"] }
                ]);
            });
        });

        it("keeps the load's rows when a quiet read that started during it fails", async () => {
            await setup();
            const loaded = createSummary({ menuId: "loaded", title: "Loaded", slug: "loaded" });
            let resolveLoad: (list: MenuSummaryList) => void = () => undefined;
            listMenuSummaries.mockImplementationOnce(
                () =>
                    new Promise<Result<MenuSummaryList, DomainError>>(
                        resolve => (resolveLoad = value => resolve(Result.ok(value)))
                    )
            );
            listMenuSummaries.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Read failed." }))
            );

            const refreshing = presenter.actions.refresh();
            await vi.waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
            buildMessages.received("group-main");
            await vi.waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(3));
            await new Promise(resolve => setTimeout(resolve, 0));
            resolveLoad({ items: [loaded], truncated: false });
            await refreshing;
            await settle();

            expect(presenter.vm.list.rows.map(row => row.id)).toEqual(["loaded"]);
        });

        it("sorts by savedOn descending", async () => {
            await setup();
            presenter.actions.sort.set("savedOn", "DESC");
            await settle();

            expect(presenter.vm.list.rows.map(row => row.id)).toEqual([
                "main",
                "footer",
                "sidebar",
                "header"
            ]);
        });

        it("loads once across search, filter and sort, and again on refresh", async () => {
            await setup();
            presenter.actions.search.set("main");
            await vi.waitFor(() => expect(presenter.vm.list.rows).toHaveLength(1));
            presenter.actions.filter.set("status", "draft");
            await settle();
            presenter.actions.sort.set("title", "ASC");
            await settle();
            presenter.actions.filter.clear("status");
            await settle();
            presenter.actions.search.clear();
            await settle();
            expect(presenter.vm.list.rows).toHaveLength(4);
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);

            await presenter.refresh();
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);

            presenter.actions.filter.set("status", "draft");
            await settle();
            await presenter.actions.refresh();
            expect(listMenuSummaries).toHaveBeenCalledTimes(3);
            expect(presenter.vm.list.rows).toHaveLength(3);
        });

        it("tells the assistant the menus on screen", async () => {
            await setup();
            await vi.waitFor(() => {
                expect(pageContext.get()?.view).toBe("Navigation menus");
            });
            expect(pageContext.get()?.details["visibleRows"]).toEqual([
                { id: "main", title: "Main menu" },
                { id: "footer", title: "Footer" },
                { id: "sidebar", title: "Sidebar" },
                { id: "header", title: "Header" }
            ]);

            presenter.dispose();
            expect(pageContext.get()).toBeNull();
        });
    });

    describe("expanded", () => {
        it("lets a context group be collapsed and expanded again", async () => {
            await setup();
            presenter.actions.filter.set("status", "changesPending");
            await settle();
            expect(presenter.vm.expanded).toEqual({ main: true });

            presenter.setExpanded({});
            expect(presenter.vm.expanded).toEqual({});

            presenter.setExpanded({ main: true });
            expect(presenter.vm.expanded).toEqual({ main: true });
        });

        it("expands every group with copies for `true`", async () => {
            await setup();

            presenter.setExpanded(true);

            expect(presenter.vm.expanded).toEqual({ main: true });
        });
    });

    describe("delete", () => {
        it("confirms, deletes, closes, and keeps the row hidden after the refresh", async () => {
            await setup();
            presenter.requestDelete("footer");
            expect(presenter.vm.deleteDialog).toEqual({
                kind: "confirm",
                menuId: "footer",
                title: "Footer",
                slug: "footer",
                deleting: false,
                error: null
            });

            await presenter.confirmDelete();

            expect(deleteMenu).toHaveBeenCalledWith("footer");
            expect(presenter.vm.deleteDialog).toBeNull();
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            expect(presenter.vm.list.rows.map(row => row.id)).toEqual([
                "main",
                "sidebar",
                "header"
            ]);
        });

        it("opens the blocked dialog for an original with copies without a request", async () => {
            await setup();
            presenter.requestDelete("main");

            expect(presenter.vm.deleteDialog).toEqual({
                kind: "blocked",
                menuId: "main",
                title: "Main menu",
                copies: [
                    { menuId: "main-fr", title: "Menu principal", languageLabel: "French" },
                    { menuId: "main-de", title: "Hauptmenü", languageLabel: "German" }
                ]
            });
            await presenter.confirmDelete();
            expect(deleteMenu).not.toHaveBeenCalled();
        });

        it("lists the copies, not the original that carries its own id as rootMenuId", async () => {
            await setup({ summaries: [main, mainDe] });
            presenter.requestDelete("main");

            expect(presenter.vm.deleteDialog).toEqual({
                kind: "blocked",
                menuId: "main",
                title: "Main menu",
                copies: [{ menuId: "main-de", title: "Hauptmenü", languageLabel: "German" }]
            });
        });

        it("confirms instead when no copy of the original is loaded or left", async () => {
            await setup({ summaries: [main] });
            presenter.requestDelete("main");
            expect(presenter.vm.deleteDialog?.kind).toBe("confirm");

            await setup();
            presenter.requestDelete("main-de");
            await presenter.confirmDelete();
            presenter.requestDelete("main-fr");
            await presenter.confirmDelete();

            presenter.requestDelete("main");
            expect(presenter.vm.deleteDialog).toEqual({
                kind: "confirm",
                menuId: "main",
                title: "Main menu",
                slug: "main",
                deleting: false,
                error: null
            });
        });

        it("switches to the blocked dialog with the server's copy ids", async () => {
            await setup();
            deleteMenu.mockResolvedValueOnce(
                Result.fail(new NavigationMenuHasCopiesError("footer", ["copy-new", "main-de"]))
            );
            presenter.requestDelete("footer");
            await presenter.confirmDelete();

            expect(presenter.vm.deleteDialog).toEqual({
                kind: "blocked",
                menuId: "footer",
                title: "Footer",
                copies: [
                    { menuId: "copy-new", title: "copy-new", languageLabel: "" },
                    { menuId: "main-de", title: "Hauptmenü", languageLabel: "German" }
                ]
            });
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);
        });

        it("keeps the dialog open with the error on another failure", async () => {
            await setup();
            deleteMenu.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Network down." }))
            );
            presenter.requestDelete("footer");
            await presenter.confirmDelete();

            expect(presenter.vm.deleteDialog).toEqual({
                kind: "confirm",
                menuId: "footer",
                title: "Footer",
                slug: "footer",
                deleting: false,
                error: "Network down."
            });
            expect(presenter.vm.list.rows).toHaveLength(4);

            presenter.closeDeleteDialog();
            expect(presenter.vm.deleteDialog).toBeNull();
        });

        it("disables delete without the permission", async () => {
            await setup({ canDelete: false });

            const row = rowById("footer");
            expect(row.canDelete).toBe(false);
            expect(row.deleteDisabledReason).toBe("You are not allowed to delete menus.");
            expect(presenter.vm.permissions).toEqual({
                canRead: true,
                canCreate: true,
                canDelete: false,
                canReadSettings: true
            });

            presenter.requestDelete("footer");
            expect(presenter.vm.deleteDialog).toBeNull();
        });

        it("disables open and delete while the group is duplicating", async () => {
            const duplicating = createSummary({
                menuId: "copying",
                title: "Copying",
                duplicating: true,
                duplicate: { created: 1, total: 3, running: true }
            });
            await setup({ summaries: [duplicating] });

            const row = rowById("copying");
            expect(row.canOpen).toBe(false);
            expect(row.canDelete).toBe(false);
            expect(row.deleteDisabledReason).toBe("This menu is being duplicated.");

            presenter.requestDelete("copying");
            expect(presenter.vm.deleteDialog).toBeNull();
        });

        it("lets a stopped duplicate be deleted, but not opened", async () => {
            const stopped = createSummary({
                menuId: "stopped",
                title: "Stopped",
                duplicating: true,
                duplicate: { created: 1, total: 3, running: false }
            });
            await setup({ summaries: [stopped] });

            const row = rowById("stopped");
            expect(row.status).toBe("duplicationIncomplete");
            expect(row.canOpen).toBe(false);
            expect(row.canDelete).toBe(true);
            expect(row.deleteDisabledReason).toBeNull();

            presenter.requestDelete("stopped");
            expect(presenter.vm.deleteDialog?.kind).toBe("confirm");
        });

        it("leaves copies deleted this session out of the blocked dialog", async () => {
            await setup();
            presenter.requestDelete("main-de");
            await presenter.confirmDelete();

            presenter.requestDelete("main");
            expect(presenter.vm.deleteDialog).toEqual({
                kind: "blocked",
                menuId: "main",
                title: "Main menu",
                copies: [{ menuId: "main-fr", title: "Menu principal", languageLabel: "French" }]
            });
        });

        it("resets the dialog and the expanded state on dispose", async () => {
            await setup();
            presenter.actions.filter.set("status", "changesPending");
            await settle();
            presenter.setExpanded({ footer: true });
            presenter.requestDelete("main-de");
            expect(presenter.vm.deleteDialog?.kind).toBe("confirm");

            presenter.dispose();
            expect(presenter.vm.deleteDialog).toBeNull();
            expect(presenter.vm.expanded).toEqual({ main: true });
        });
    });

    describe("rebuild", () => {
        const publishedFooter: MenuSummary = {
            ...footer,
            groupId: "footer",
            rootMenuId: "footer",
            copyCount: 1,
            status: "published",
            publishedRevisionId: "footer#0001"
        };
        const footerDe = createSummary({
            menuId: "footer-de",
            title: "Fußzeile",
            slug: "footer",
            language: "de-DE",
            groupId: "footer",
            isRoot: false,
            rootMenuId: "footer"
        });

        it("keeps the group building when a read that was already in flight lands after the mark", async () => {
            await setup({ summaries: [publishedFooter, footerDe] });
            let resolveRead: (list: MenuSummaryList) => void = () => undefined;
            listMenuSummaries.mockImplementationOnce(
                () =>
                    new Promise<Result<MenuSummaryList, DomainError>>(
                        resolve => (resolveRead = value => resolve(Result.ok(value)))
                    )
            );

            buildMessages.received("footer");
            await presenter.rebuild("footer");
            expect(rowById("footer").build.kind).toBe("building");
            resolveRead({ items: [publishedFooter, footerDe], truncated: false });
            await settle();

            expect(rowById("footer").build.kind).toBe("building");
        });

        it("keeps the read of an early build message when the rebuild resolves after it", async () => {
            await setup({ summaries: [publishedFooter, footerDe] });
            let resolveWrite: (value: boolean) => void = () => undefined;
            rebuildMenu.mockImplementationOnce(
                () =>
                    new Promise<Result<boolean, DomainError>>(
                        resolve => (resolveWrite = value => resolve(Result.ok(value)))
                    )
            );

            const rebuilding = presenter.rebuild("footer");
            expect(rowById("footer").build.kind).toBe("building");
            buildMessages.received("footer");
            await settle();
            expect(rowById("footer").build.kind).toBe("notBuilt");
            resolveWrite(true);
            await rebuilding;
            await settle();

            expect(rowById("footer").build.kind).toBe("notBuilt");
        });

        it("shows the group as building at once, without reading the list", async () => {
            await setup({ summaries: [publishedFooter, footerDe] });
            expect(rowById("footer").build.kind).toBe("notBuilt");

            const result = await presenter.rebuild("footer");

            expect(rebuildMenu).toHaveBeenCalledWith("footer");
            expect(result).toEqual({ error: null });
            expect(rowById("footer").build.kind).toBe("building");
            expect(rowById("footer-de").build.kind).toBe("building");
            await settle();
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);
        });

        it("returns the message of a failing rebuild and takes the mark back with a read", async () => {
            await setup({ summaries: [publishedFooter] });
            rebuildMenu.mockResolvedValueOnce(
                Result.fail(new DomainError({ message: "Rebuild failed." }))
            );

            const result = await presenter.rebuild("footer");

            expect(result).toEqual({ error: "Rebuild failed." });
            await settle();
            expect(rowById("footer").build.kind).toBe("notBuilt");
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
        });

        it("explains why a row cannot be rebuilt without the edit permission", async () => {
            await setup({ summaries: [footer], canEdit: false });

            const row = rowById("footer");
            expect(row.canRebuild).toBe(false);
            expect(row.rebuildDisabledReason).toBe("You are not allowed to rebuild menus.");
            await presenter.rebuild("footer");
            expect(rebuildMenu).not.toHaveBeenCalled();
        });

        it("explains why a duplicating row cannot be rebuilt", async () => {
            await setup({
                summaries: [createSummary({ menuId: "dup", title: "Dup", duplicating: true })]
            });

            const row = rowById("dup");
            expect(row.canRebuild).toBe(false);
            expect(row.rebuildDisabledReason).toBe("This menu is being duplicated.");
        });

        it("explains why a row with nothing published cannot be rebuilt", async () => {
            await setup({ summaries: [footer] });

            const row = rowById("footer");
            expect(row.canRebuild).toBe(false);
            expect(row.rebuildDisabledReason).toBe("Publish the menu first.");
            const result = await presenter.rebuild("footer");
            expect(result).toEqual({ error: "Publish the menu first." });
            expect(rebuildMenu).not.toHaveBeenCalled();
        });

        it("allows a rebuild on a menu that can be rebuilt", async () => {
            await setup({ summaries: [publishedFooter] });

            expect(rowById("footer").canRebuild).toBe(true);
            expect(rowById("footer").rebuildDisabledReason).toBeNull();
        });
    });

    describe("build messages", () => {
        const built = { ...footer.build, builtAt: "2026-12-05T10:00:00.000Z" };
        const idle = createSummary({
            menuId: "idle",
            title: "Idle",
            slug: "idle",
            groupId: "group-idle",
            rootMenuId: "idle",
            publishedRevisionId: "idle#0001"
        });
        const other = createSummary({
            menuId: "other",
            title: "Other",
            slug: "other",
            groupId: "group-other",
            rootMenuId: "other"
        });

        it("reads the list quietly once when a shown group's build ends, even one this tab did not start", async () => {
            await setup({ summaries: [idle, other], canEdit: true });
            expect(rowById("idle").build.kind).toBe("notBuilt");
            let resolveRead: (list: MenuSummaryList) => void = () => undefined;
            listMenuSummaries.mockImplementationOnce(
                () =>
                    new Promise<Result<MenuSummaryList, DomainError>>(
                        resolve => (resolveRead = value => resolve(Result.ok(value)))
                    )
            );

            buildMessages.received("group-idle");

            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            expect(presenter.vm.list.pagination.loading).toBe(false);
            resolveRead({ items: [{ ...idle, build: built }, other], truncated: false });
            await vi.waitFor(() => expect(rowById("idle").build.kind).toBe("built"));
            expect(presenter.vm.list.pagination.loading).toBe(false);
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
        });

        it("keeps the search, filters and expanded groups after the quiet read", async () => {
            await setup();
            presenter.actions.search.set("main");
            await vi.waitFor(() => expect(presenter.vm.list.rows).toHaveLength(1));
            presenter.actions.filter.set("status", "draft");
            await settle();
            presenter.setExpanded({ main: true });
            const rows = shape(presenter.vm.list.rows);
            const expanded = presenter.vm.expanded;
            expect(rows).toHaveLength(1);

            buildMessages.received("group-main");

            await vi.waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
            await settle();
            expect(shape(presenter.vm.list.rows)).toEqual(rows);
            expect(presenter.vm.expanded).toEqual(expanded);
            expect(presenter.vm.list.appliedQuery?.search).toBe("main");
        });

        it("ignores a message for a group it does not show", async () => {
            await setup({ summaries: [idle] });

            buildMessages.received("group-unknown");

            await settle();
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);
        });

        it("stops listening after dispose", async () => {
            await setup({ summaries: [idle] });

            presenter.dispose();
            buildMessages.received("group-idle");

            await settle();
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);
        });
    });

    describe("build fallback", () => {
        const building = createSummary({
            menuId: "building",
            title: "Building",
            slug: "building",
            build: { ...footer.build, building: true }
        });
        const duplicating = createSummary({
            menuId: "dup",
            title: "Dup",
            duplicating: true,
            duplicate: { created: 1, total: 3, running: true }
        });

        beforeEach(() => {
            vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it("reads quietly every 60 s while a menu is building, until none is", async () => {
            await setup({ summaries: [footer, building] });
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);

            await vi.advanceTimersByTimeAsync(5000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);

            await vi.advanceTimersByTimeAsync(55_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            expect(presenter.vm.list.pagination.loading).toBe(false);

            listMenuSummaries.mockResolvedValue(
                Result.ok({
                    items: [footer, { ...building, build: footer.build }],
                    truncated: false
                })
            );
            await vi.advanceTimersByTimeAsync(60_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(3);
            expect(rowById("building").build.kind).toBe("notBuilt");

            await vi.advanceTimersByTimeAsync(240_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(3);
        });

        it("starts after a rebuild marks a group as building", async () => {
            const publishedFooter = {
                ...footer,
                groupId: "footer",
                publishedRevisionId: "footer#0001"
            };
            await setup({ summaries: [publishedFooter] });
            await vi.advanceTimersByTimeAsync(120_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);

            await presenter.rebuild("footer");
            await vi.advanceTimersByTimeAsync(60_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
        });

        it("reads quietly while a duplicate is running", async () => {
            await setup({ summaries: [duplicating] });

            await vi.advanceTimersByTimeAsync(60_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
        });

        it("does not read again when no menu is building", async () => {
            await setup({ summaries: [footer] });

            await vi.advanceTimersByTimeAsync(240_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);
        });

        it("keeps one timer: a load in between starts the 60 s again", async () => {
            await setup({ summaries: [building] });

            await vi.advanceTimersByTimeAsync(30_000);
            await presenter.refresh();
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);

            await vi.advanceTimersByTimeAsync(30_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            await vi.advanceTimersByTimeAsync(30_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(3);
        });

        it("stops after dispose", async () => {
            await setup({ summaries: [building] });

            presenter.dispose();
            await vi.advanceTimersByTimeAsync(240_000);
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);
        });
    });
    describe("language copies", () => {
        it("opens the drawer without a list read and ignores the build-end re-read", async () => {
            await setup();
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);

            presenter.openLanguageCopies("main");
            await vi.waitFor(() => expect(getMenuCopies).toHaveBeenCalledTimes(1));
            expect(presenter.languageCopies.vm.open).toBe(true);

            // The group id is the root's menu id: only the drawer listens to this one.
            buildMessages.received("main");
            await vi.waitFor(() => expect(getMenuCopies).toHaveBeenCalledTimes(2));
            await settle();

            expect(listMenuSummaries).toHaveBeenCalledTimes(1);
        });

        it("re-reads the list once after a mode change", async () => {
            await setup();
            presenter.openLanguageCopies("main");
            await vi.waitFor(() => expect(presenter.languageCopies.vm.copies).toHaveLength(1));

            await presenter.languageCopies.setSyncMode("main-de", "manual");

            await vi.waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
            await settle();
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
        });

        it("re-reads the list once after a create", async () => {
            await setup();
            presenter.openLanguageCopies("main");
            await vi.waitFor(() => expect(presenter.languageCopies.vm.copies).toHaveLength(1));
            presenter.languageCopies.openCreate();
            presenter.languageCopies.setCreateLanguage("fr-FR");
            await vi.waitFor(() =>
                expect(presenter.languageCopies.vm.create?.canSubmit).toBe(true)
            );

            await presenter.languageCopies.createCopy();

            await vi.waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
            await settle();
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
        });

        it("has no unsaved changes of its own", async () => {
            await setup();
            presenter.openLanguageCopies("main");
            await vi.waitFor(() => expect(presenter.languageCopies.vm.copies).toHaveLength(1));

            const line = presenter.languageCopies.vm.copies[0];
            expect(line.syncModeOptions.every(option => option.disabled === false)).toBe(true);
        });

        it("disposes the drawer presenter with the list", async () => {
            await setup();
            presenter.openLanguageCopies("main");
            await vi.waitFor(() => expect(presenter.languageCopies.vm.open).toBe(true));

            presenter.dispose();

            expect(presenter.languageCopies.vm.open).toBe(false);
            expect(presenter.languageCopies.vm.root).toBeNull();
        });
    });
});
