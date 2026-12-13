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
import { GetCodeChangesUseCase } from "~/admin/features/GetCodeChanges/abstractions.js";
import type { CodeChanges } from "~/admin/domain/settings/CodeChanges.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions.js";
import { RetryMenuGroupDuplicateUseCase } from "~/admin/features/RetryMenuGroupDuplicate/abstractions.js";
import { LanguageCopiesPresenter } from "../LanguageCopies/LanguageCopiesPresenter.js";
import { DetachCopyPresenter } from "../Lifecycle/DetachCopy/DetachCopyPresenter.js";
import { DuplicateMenuPresenter } from "../Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { MenuListPresenter as Abstraction, NO_LANGUAGE_FILTER } from "./abstractions.js";
import type { MenuDeleteBlockedCopy, MenuListRow } from "./abstractions.js";
import { MenuListPresenter } from "./MenuListPresenter.js";

interface ISummaryOverrides extends Partial<MenuSummary> {}

interface ISetupOptions {
    summaries?: MenuSummary[];
    truncated?: boolean;
    languages?: LanguageDto[] | Error | null;
    canDelete?: boolean;
    canEdit?: boolean;
    canCreate?: boolean;
    canEditSettings?: boolean;
    codeChanges?: CodeChanges | Error;
    /** The code changes read waits for `releaseCodeChanges`. */
    deferCodeChanges?: boolean;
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
    modifiedBySync: true,
    syncMode: "manual"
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
    needsAttention: true,
    syncMode: "publish"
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

const OUTDATED: CodeChanges = {
    builtMenus: 5,
    outdatedMenus: 2,
    changes: [{ part: "settings", names: [] }],
    truncated: false
};

const blockedCopy = (
    menuId: string,
    title: string,
    languageLabel: string,
    statusLine: string
): MenuDeleteBlockedCopy => ({
    menuId,
    title,
    languageLabel,
    statusLine,
    canDetach: true,
    detachDisabledReason: null,
    canDelete: true,
    deleteDisabledReason: null
});

const FRENCH = blockedCopy(
    "main-fr",
    "Menu principal",
    "French",
    "Draft · Publish (with original)"
);
const GERMAN = blockedCopy("main-de", "Hauptmenü", "German", "Changes pending · Manual");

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
    let retryDuplicate: Mock;
    let detachMenuCopy: Mock;
    let getMenuCopies: Mock;
    let buildMessages: MenuBuildMessagesAbstraction.Interface;
    let getCodeChanges: Mock;
    let releaseCodeChanges: () => void = () => undefined;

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

        retryDuplicate = vi.fn(async () => Result.ok(undefined));
        container.registerInstance(RetryMenuGroupDuplicateUseCase, {
            execute: retryDuplicate
        } as unknown as RetryMenuGroupDuplicateUseCase.Interface);
        detachMenuCopy = vi.fn(async () => Result.ok({}));
        container.registerInstance(DetachMenuCopyUseCase, {
            execute: detachMenuCopy
        } as unknown as DetachMenuCopyUseCase.Interface);
        container.registerInstance(DuplicateMenuGroupUseCase, {
            execute: vi.fn(async () => Result.ok({}))
        } as unknown as DuplicateMenuGroupUseCase.Interface);
        container.registerInstance(CheckMenuSlugUseCase, {
            execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
        } as unknown as CheckMenuSlugUseCase.Interface);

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
            canCreate: vi.fn(() => options.canCreate ?? true),
            canEdit: vi.fn((area: string) =>
                area === "settings" ? (options.canEditSettings ?? false) : (options.canEdit ?? true)
            ),
            canDelete: vi.fn(() => canDelete),
            canPublish: vi.fn(() => true)
        } as unknown as NavigationMenuPermissions.Interface);

        const codeChanges = options.codeChanges ?? OUTDATED;
        const codeChangesGate = new Promise<void>(resolve => {
            releaseCodeChanges = resolve;
        });
        getCodeChanges = vi.fn(async () => {
            if (options.deferCodeChanges) {
                await codeChangesGate;
            }
            if (codeChanges instanceof Error) {
                return Result.fail(new DomainError({ message: codeChanges.message }));
            }
            return Result.ok(codeChanges);
        });
        container.registerInstance(GetCodeChangesUseCase, {
            execute: getCodeChanges
        } as unknown as GetCodeChangesUseCase.Interface);

        container.register(LanguageCopiesPresenter);
        container.register(DetachCopyPresenter);
        container.register(DuplicateMenuPresenter);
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

    describe("code changed line", () => {
        it("has the title text with settings access and outdated menus", async () => {
            await setup({ canEditSettings: true });
            await vi.waitFor(() =>
                expect(presenter.vm.codeChanged).toBe("Code changed since the last build")
            );
            expect(getCodeChanges).toHaveBeenCalledTimes(1);
        });

        it("reads nothing and shows nothing without settings access", async () => {
            await setup({ canEditSettings: false });
            await settle();
            expect(getCodeChanges).not.toHaveBeenCalled();
            expect(presenter.vm.codeChanged).toBeNull();
        });

        it("stays empty when no menu is outdated", async () => {
            await setup({ canEditSettings: true, codeChanges: { ...OUTDATED, outdatedMenus: 0 } });
            await settle();
            expect(getCodeChanges).toHaveBeenCalledTimes(1);
            expect(presenter.vm.codeChanged).toBeNull();
        });

        it("stays empty when the read fails", async () => {
            await setup({ canEditSettings: true, codeChanges: new Error("Read failed.") });
            await settle();
            expect(getCodeChanges).toHaveBeenCalledTimes(1);
            expect(presenter.vm.codeChanged).toBeNull();
        });

        it("ignores a read that resolves after dispose", async () => {
            await setup({ canEditSettings: true, deferCodeChanges: true });
            presenter.dispose();
            releaseCodeChanges();
            await settle();
            expect(getCodeChanges).toHaveBeenCalledTimes(1);
            expect(presenter.vm.codeChanged).toBeNull();
        });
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
                { code: "de-DE", label: "German (de-DE)" },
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
                { code: "en-US", label: "English (en-US)" },
                { code: "de-DE", label: "German (de-DE)" },
                { code: "fr-FR", label: "French (fr-FR)" },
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
                languageLabel: null,
                returnTo: null,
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
                canDeleteMenu: false,
                copies: [FRENCH, GERMAN]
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
                canDeleteMenu: false,
                copies: [GERMAN]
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
                languageLabel: null,
                returnTo: null,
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
                canDeleteMenu: false,
                copies: [
                    {
                        menuId: "copy-new",
                        title: "copy-new",
                        languageLabel: "",
                        statusLine: "",
                        canDetach: false,
                        detachDisabledReason: null,
                        canDelete: true,
                        deleteDisabledReason: null
                    },
                    GERMAN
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
                languageLabel: null,
                returnTo: null,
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
            expect(row.deleteDisabledReason).toBe("This menu is still being duplicated.");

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
                canDeleteMenu: false,
                copies: [FRENCH]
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
            expect(row.rebuildDisabledReason).toBe("This menu is still being duplicated.");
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
        it("opens the drawer without a list read; a build end re-reads the list once, the drawer adds none", async () => {
            // Real data: the group id is the root's menu id (spec 5.3).
            const root = { ...main, groupId: "main" };
            const copy = { ...mainDe, groupId: "main" };
            await setup({ summaries: [root, copy] });
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);

            presenter.openLanguageCopies("main");
            await vi.waitFor(() => expect(getMenuCopies).toHaveBeenCalledTimes(1));
            expect(presenter.languageCopies.vm.open).toBe(true);
            expect(listMenuSummaries).toHaveBeenCalledTimes(1);

            // The list and the drawer both listen to this group: one read each.
            buildMessages.received("main");
            await vi.waitFor(() => expect(getMenuCopies).toHaveBeenCalledTimes(2));
            await vi.waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
            await settle();

            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            expect(getMenuCopies).toHaveBeenCalledTimes(2);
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

        it("re-reads the list once after a detach from the drawer", async () => {
            await setup();
            presenter.openLanguageCopies("main");
            await vi.waitFor(() => expect(presenter.languageCopies.vm.copies).toHaveLength(1));
            presenter.languageCopies.openDetach("main-de");
            presenter.languageCopies.detach.setIdentifier("main-de");
            await vi.waitFor(() => expect(presenter.languageCopies.detach.vm.canSubmit).toBe(true));

            await presenter.languageCopies.detach.submit();

            expect(detachMenuCopy).toHaveBeenCalledWith("main-de", "main-de");
            await vi.waitFor(() => expect(getMenuCopies).toHaveBeenCalledTimes(2));
            await vi.waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
            await settle();
            expect(listMenuSummaries).toHaveBeenCalledTimes(2);
        });

        it("has no unsaved changes of its own", async () => {
            await setup();
            presenter.openLanguageCopies("main");
            await vi.waitFor(() => expect(presenter.languageCopies.vm.copies).toHaveLength(1));

            const line = presenter.languageCopies.vm.copies[0];
            expect(line.blockedSyncModes).toEqual([]);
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
    describe("lifecycle", () => {
        const STILL_DUPLICATING = "This menu is still being duplicated.";
        const runningRoot = createSummary({
            menuId: "dup",
            title: "Dup",
            slug: "dup",
            groupId: "group-dup",
            rootMenuId: "dup",
            copyCount: 1,
            duplicating: true,
            duplicate: { created: 1, total: 2, running: true }
        });
        const runningCopy = createSummary({
            menuId: "dup-de",
            title: "Dup DE",
            slug: "dup",
            language: "de-DE",
            groupId: "group-dup",
            isRoot: false,
            rootMenuId: "dup",
            duplicating: true,
            duplicate: { created: 1, total: 2, running: true }
        });
        const stopped = createSummary({
            menuId: "stopped",
            title: "Stopped",
            slug: "stopped",
            groupId: "group-stopped",
            rootMenuId: "stopped",
            duplicating: true,
            duplicate: { created: 1, total: 3, running: false }
        });

        describe("row flags", () => {
            it("lets a root duplicate and a copy detach", async () => {
                await setup();

                expect(rowById("main").canDuplicate).toBe(true);
                expect(rowById("main").canDetach).toBe(false);
                expect(rowById("main-de").canDetach).toBe(true);
                expect(rowById("main-de").canDuplicate).toBe(true);
                expect(rowById("main").stoppedDuplicate).toBe(false);
                expect(rowById("main").canRetryDuplicate).toBe(false);
            });

            it("flags a stopped duplicate and lets it retry", async () => {
                await setup({ summaries: [stopped] });

                const row = rowById("stopped");
                expect(row.stoppedDuplicate).toBe(true);
                expect(row.canRetryDuplicate).toBe(true);
                expect(row.retryDisabledReason).toBeNull();
            });

            it("disables Menu settings, Duplicate and Detach on every row of a running duplicate", async () => {
                await setup({ summaries: [runningRoot, runningCopy] });

                const root = rowById("dup");
                const copy = rowById("dup-de");
                expect(root.stoppedDuplicate).toBe(false);
                expect(root.duplicatingDisabledReason).toBe(STILL_DUPLICATING);
                expect(root.canDuplicate).toBe(false);
                expect(root.duplicateDisabledReason).toBe(STILL_DUPLICATING);
                expect(copy.duplicatingDisabledReason).toBe(STILL_DUPLICATING);
                expect(copy.canDetach).toBe(false);
                expect(copy.detachDisabledReason).toBe(STILL_DUPLICATING);
                expect(copy.canRetryDuplicate).toBe(false);
            });

            it("gives the reasons without the create and edit permissions", async () => {
                await setup({ canCreate: false, canEdit: false });

                expect(rowById("main").duplicateDisabledReason).toBe(
                    "You are not allowed to create menus."
                );
                expect(rowById("main-de").detachDisabledReason).toBe(
                    "You are not allowed to edit menus."
                );
            });

            it("gives the create reason to Retry without the create permission", async () => {
                await setup({ summaries: [stopped], canCreate: false });

                const row = rowById("stopped");
                expect(row.canRetryDuplicate).toBe(false);
                expect(row.retryDisabledReason).toBe("You are not allowed to create menus.");
            });
        });

        describe("retry", () => {
            beforeEach(() => {
                vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
            });

            afterEach(() => {
                vi.useRealTimers();
            });

            it("retries once, shows the group as running and schedules the fallback read", async () => {
                await setup({ summaries: [stopped] });

                const result = await presenter.retryDuplicate("stopped");

                expect(result).toEqual({ error: null });
                expect(retryDuplicate).toHaveBeenCalledTimes(1);
                expect(retryDuplicate).toHaveBeenCalledWith("group-stopped");
                expect(rowById("stopped").status).toBe("duplicating");
                expect(rowById("stopped").stoppedDuplicate).toBe(false);
                expect(listMenuSummaries).toHaveBeenCalledTimes(1);

                await vi.advanceTimersByTimeAsync(60_000);
                expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            });

            it("sends one retry for a double click", async () => {
                await setup({ summaries: [stopped] });

                const results = await Promise.all([
                    presenter.retryDuplicate("stopped"),
                    presenter.retryDuplicate("stopped")
                ]);

                expect(retryDuplicate).toHaveBeenCalledTimes(1);
                expect(results).toEqual([{ error: null }, { error: null }]);
            });

            it("returns the failure text and leaves the row stopped", async () => {
                await setup({ summaries: [stopped] });
                retryDuplicate.mockResolvedValueOnce(
                    Result.fail(new DomainError({ message: "Network down." }))
                );

                const result = await presenter.retryDuplicate("stopped");

                expect(result).toEqual({ error: "Network down." });
                expect(rowById("stopped").status).toBe("duplicationIncomplete");
                await vi.advanceTimersByTimeAsync(120_000);
                expect(listMenuSummaries).toHaveBeenCalledTimes(1);
            });

            it("does not call the use case when Retry is disabled", async () => {
                await setup({ summaries: [stopped], canCreate: false });

                const result = await presenter.retryDuplicate("stopped");

                expect(result).toEqual({ error: "You are not allowed to create menus." });
                expect(retryDuplicate).not.toHaveBeenCalled();
            });
        });

        describe("blocked dialog", () => {
            const openBlocked = async (options: ISetupOptions = {}): Promise<void> => {
                await setup(options);
                presenter.requestDelete("main");
            };

            const blocked = () => {
                const dialog = presenter.vm.deleteDialog;
                if (dialog?.kind !== "blocked") {
                    throw new Error("The blocked dialog is not open.");
                }
                return dialog;
            };

            it("carries per-copy permissions", async () => {
                await openBlocked({ canEdit: false });

                expect(blocked().copies.map(copy => copy.canDetach)).toEqual([false, false]);
                expect(blocked().copies[0].detachDisabledReason).toBe(
                    "You are not allowed to edit menus."
                );
                expect(blocked().copies.map(copy => copy.canDelete)).toEqual([true, true]);
                expect(blocked().copies[0].deleteDisabledReason).toBeNull();
            });

            it("confirms a copy delete with the language and returns to the blocked dialog without the copy", async () => {
                await openBlocked();

                presenter.requestCopyDelete("main-de");

                const confirm = presenter.vm.deleteDialog;
                expect(confirm).toMatchObject({
                    kind: "confirm",
                    menuId: "main-de",
                    title: "Hauptmenü",
                    languageLabel: "German"
                });
                await presenter.confirmDelete();

                expect(deleteMenu).toHaveBeenCalledWith("main-de");
                expect(presenter.vm.deleteDialog).toEqual({
                    kind: "blocked",
                    menuId: "main",
                    title: "Main menu",
                    canDeleteMenu: false,
                    copies: [FRENCH]
                });
            });

            it("returns to the blocked dialog with the copy on cancel", async () => {
                await openBlocked();
                presenter.requestCopyDelete("main-de");

                presenter.closeDeleteDialog();

                expect(blocked().copies).toEqual([FRENCH, GERMAN]);
            });

            it("keeps the failed copy delete in the confirm", async () => {
                await openBlocked();
                deleteMenu.mockResolvedValueOnce(
                    Result.fail(new DomainError({ message: "Network down." }))
                );
                presenter.requestCopyDelete("main-de");

                await presenter.confirmDelete();

                expect(presenter.vm.deleteDialog).toMatchObject({
                    kind: "confirm",
                    error: "Network down."
                });
                presenter.closeDeleteDialog();
                expect(blocked().copies).toEqual([FRENCH, GERMAN]);
            });

            it("ignores a copy delete outside the blocked dialog", async () => {
                await setup();
                presenter.requestCopyDelete("main-de");

                expect(presenter.vm.deleteDialog).toBeNull();
            });

            it("enables Delete menu once the last copy is deleted and confirms the original", async () => {
                await openBlocked();
                presenter.requestCopyDelete("main-de");
                await presenter.confirmDelete();
                presenter.requestCopyDelete("main-fr");
                await presenter.confirmDelete();

                expect(blocked().copies).toEqual([]);
                expect(blocked().canDeleteMenu).toBe(true);

                presenter.requestRootDelete();

                expect(presenter.vm.deleteDialog).toEqual({
                    kind: "confirm",
                    menuId: "main",
                    title: "Main menu",
                    slug: "main",
                    languageLabel: null,
                    returnTo: null,
                    deleting: false,
                    error: null
                });
            });

            it("does not open the original's confirm while copies are left", async () => {
                await openBlocked();

                presenter.requestRootDelete();

                expect(presenter.vm.deleteDialog?.kind).toBe("blocked");
            });

            it("confirms a copy from its row menu with the language", async () => {
                await setup();

                presenter.requestDelete("main-fr");

                expect(presenter.vm.deleteDialog).toMatchObject({
                    kind: "confirm",
                    menuId: "main-fr",
                    title: "Menu principal",
                    languageLabel: "French",
                    returnTo: null
                });
            });

            it("still switches to the blocked dialog on a HasCopies answer", async () => {
                await setup({ summaries: [footer] });
                deleteMenu.mockResolvedValueOnce(
                    Result.fail(new NavigationMenuHasCopiesError("footer", ["ghost"]))
                );
                presenter.requestDelete("footer");

                await presenter.confirmDelete();

                expect(presenter.vm.deleteDialog).toMatchObject({
                    kind: "blocked",
                    canDeleteMenu: false
                });
            });
        });

        describe("detach", () => {
            it("opens the Detach dialog for a copy", async () => {
                await setup();

                presenter.openDetach("main-de");

                expect(presenter.detach.vm.open).toBe(true);
                expect(presenter.detach.vm.title).toBe("Detach German copy?");
            });

            it("does not open it for an original or a disabled copy", async () => {
                await setup({ canEdit: false });

                presenter.openDetach("main");
                presenter.openDetach("main-de");

                expect(presenter.detach.vm.open).toBe(false);
            });

            it("returns to the blocked dialog with the copy after a cancel", async () => {
                await setup();
                presenter.requestDelete("main");

                presenter.openDetach("main-de");
                presenter.detach.close();

                expect(presenter.vm.deleteDialog).toMatchObject({
                    kind: "blocked",
                    copies: [FRENCH, GERMAN]
                });
                expect(detachMenuCopy).not.toHaveBeenCalled();
            });

            it("returns to the blocked dialog without the copy, re-reads once and tells the host", async () => {
                await setup();
                presenter.requestDelete("main");
                const onDetached = vi.fn();

                presenter.openDetach("main-de", onDetached);
                presenter.detach.setIdentifier("main-de-own");
                await vi.waitFor(() => expect(presenter.detach.vm.canSubmit).toBe(true));
                await presenter.detach.submit();

                expect(detachMenuCopy).toHaveBeenCalledWith("main-de", "main-de-own");
                expect(onDetached).toHaveBeenCalledWith("Hauptmenü", "German");
                expect(presenter.vm.deleteDialog).toMatchObject({
                    kind: "blocked",
                    copies: [FRENCH]
                });
                await vi.waitFor(() => expect(listMenuSummaries).toHaveBeenCalledTimes(2));
                await settle();
                expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            });

            it("detached removes the copy from the blocked dialog and enables Delete menu", async () => {
                await setup({ summaries: [main, mainDe] });
                presenter.requestDelete("main");

                await presenter.detached("main-de");

                expect(presenter.vm.deleteDialog).toEqual({
                    kind: "blocked",
                    menuId: "main",
                    title: "Main menu",
                    canDeleteMenu: true,
                    copies: []
                });
                expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            });

            it("detached re-reads without a blocked dialog", async () => {
                await setup();

                await presenter.detached("main-de");

                expect(presenter.vm.deleteDialog).toBeNull();
                expect(listMenuSummaries).toHaveBeenCalledTimes(2);
            });
        });

        describe("duplicate", () => {
            it("opens the Duplicate dialog for any row", async () => {
                await setup();

                presenter.openDuplicate("main-de");

                expect(presenter.duplicate.vm.open).toBe(true);
                expect(presenter.duplicate.vm.title).toBe("Hauptmenü (copy)");
            });

            it("does not open it while the group duplicates or without the permission", async () => {
                await setup({ summaries: [runningRoot, runningCopy] });
                presenter.openDuplicate("dup");
                expect(presenter.duplicate.vm.open).toBe(false);

                await setup({ canCreate: false });
                presenter.openDuplicate("main");
                expect(presenter.duplicate.vm.open).toBe(false);
            });
        });

        describe("stopped duplicate and running copies", () => {
            const stoppedRoot = createSummary({
                menuId: "stopped",
                title: "Stopped",
                slug: "stopped",
                groupId: "group-stopped",
                rootMenuId: "stopped",
                copyCount: 1,
                duplicating: true,
                duplicate: { created: 1, total: 3, running: false }
            });
            const stoppedCopy = createSummary({
                menuId: "stopped-de",
                title: "Stopped DE",
                slug: "stopped",
                language: "de-DE",
                groupId: "group-stopped",
                isRoot: false,
                rootMenuId: "stopped",
                duplicating: true,
                duplicate: { created: 1, total: 3, running: false }
            });

            it("offers no Detach in the blocked dialog of a stopped duplicate", async () => {
                await setup({ summaries: [stoppedRoot, stoppedCopy] });
                presenter.requestDelete("stopped");

                const dialog = presenter.vm.deleteDialog;
                if (dialog?.kind !== "blocked") {
                    throw new Error("The blocked dialog is not open.");
                }
                expect(dialog.copies[0].canDetach).toBe(false);
                expect(dialog.copies[0].detachDisabledReason).toBe(
                    "Retry or delete this duplicate first."
                );
                expect(dialog.copies[0].canDelete).toBe(true);
                presenter.openDetach("stopped-de");
                expect(presenter.detach.vm.open).toBe(false);
                presenter.openDuplicate("stopped");
                expect(presenter.duplicate.vm.open).toBe(false);
            });

            it("disables a copy's Delete in the blocked dialog while its duplicate runs", async () => {
                const copy = { ...stoppedCopy, duplicate: { created: 1, total: 3, running: true } };
                const root = { ...stoppedRoot, duplicating: false, duplicate: null };
                await setup({ summaries: [root, copy] });
                presenter.requestDelete("stopped");

                const dialog = presenter.vm.deleteDialog;
                if (dialog?.kind !== "blocked") {
                    throw new Error("The blocked dialog is not open.");
                }
                expect(dialog.copies[0].canDelete).toBe(false);
                expect(dialog.copies[0].deleteDisabledReason).toBe(
                    "This menu is still being duplicated."
                );
                presenter.requestCopyDelete("stopped-de");
                expect(presenter.vm.deleteDialog?.kind).toBe("blocked");
            });
        });

        describe("review focus 5", () => {
            it("detaches one copy, deletes the other, then deletes the original", async () => {
                await setup({ summaries: [main, mainDe, mainFr] });
                presenter.requestDelete("main");
                presenter.openDetach("main-de");
                presenter.detach.setIdentifier("main-de-own");
                await vi.waitFor(() => expect(presenter.detach.vm.canSubmit).toBe(true));
                await presenter.detach.submit();
                presenter.requestCopyDelete("main-fr");
                await presenter.confirmDelete();

                expect(presenter.vm.deleteDialog).toEqual({
                    kind: "blocked",
                    menuId: "main",
                    title: "Main menu",
                    canDeleteMenu: true,
                    copies: []
                });
                presenter.requestRootDelete();
                await presenter.confirmDelete();

                expect(deleteMenu).toHaveBeenLastCalledWith("main");
                expect(presenter.vm.deleteDialog).toBeNull();
            });
        });

        describe("dispose", () => {
            it("disposes the detach and duplicate presenters", async () => {
                await setup();
                const detachDispose = vi.spyOn(presenter.detach, "dispose");
                const duplicateDispose = vi.spyOn(presenter.duplicate, "dispose");

                presenter.dispose();

                expect(detachDispose).toHaveBeenCalledTimes(1);
                expect(duplicateDispose).toHaveBeenCalledTimes(1);
            });

            it("shows no Detach dialog after dispose and the next init", async () => {
                await setup();
                presenter.requestDelete("main");
                presenter.openDetach("main-de");
                presenter.detach.setIdentifier("main-de-own");
                expect(presenter.detach.vm.open).toBe(true);

                presenter.dispose();
                presenter.init();

                expect(presenter.detach.vm.open).toBe(false);
                expect(presenter.detach.vm.error).toBeNull();
                // A close after the new init no longer brings back the old blocked dialog.
                presenter.detach.close();
                expect(presenter.vm.deleteDialog).toBeNull();
            });

            it("shows no Duplicate dialog after dispose and the next init", async () => {
                await setup();
                presenter.openDuplicate("main");
                expect(presenter.duplicate.vm.open).toBe(true);

                presenter.dispose();
                presenter.init();

                expect(presenter.duplicate.vm.open).toBe(false);
                expect(presenter.duplicate.vm.error).toBeNull();
            });

            it("drops a Detach return to the blocked dialog after dispose", async () => {
                await setup();
                presenter.requestDelete("main");
                presenter.openDetach("main-de");

                presenter.dispose();
                presenter.detach.close();

                expect(presenter.vm.deleteDialog).toBeNull();
                await settle();
                expect(listMenuSummaries).toHaveBeenCalledTimes(1);
            });
        });
    });
});
