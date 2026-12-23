import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { runInAction } from "mobx";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuGroupData } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import { UnsavedEdits } from "~/admin/domain/menuTree/UnsavedEdits.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import type { UpdateMenuInput } from "~/admin/features/UpdateMenu/abstractions/index.js";
import type { RevisionWriteDialogState } from "./abstractions.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { EditorNotifierAction } from "./EditorNotifier.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";
import { PendingRevisionIssues } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/abstractions.js";

interface ISetupOptions {
    tree?: EditorNode[];
    copy?: boolean;
    syncMode?: string;
    duplicating?: boolean;
    publishedRevisionId?: string | null;
    /** Opens this older revision instead of the latest. */
    revision?: string;
    revisions?: MenuRevisionItem[];
    /** The language copies the copies read answers with. */
    copyItems?: MenuCopyItem[];
}

interface IMenuOverrides {
    id?: string;
    version?: number;
    status?: string;
}

interface IDetailsOverrides {
    tree: EditorNode[];
    menu: IMenuOverrides;
    token: Partial<MenuEditToken>;
}

interface ILoadedTreeState {
    loadedTree: EditorNode[];
}

interface IGroupState {
    group: MenuGroupData | null;
}

interface INotifierMocks extends EditorNotifier {
    success: Mock;
    error: Mock;
    errorWithAction: Mock;
    infoWithAction: Mock;
    copyText: Mock;
}

const LATEST_VERSION = 6;

const copyItem = (menuId: string): MenuCopyItem => ({
    menuId,
    title: "Main menu",
    language: "de-DE",
    status: "published",
    syncMode: "draft",
    sourceHasChanges: false,
    syncPending: false,
    syncRecommended: false,
    publishPending: false,
    flags: { nodes: 1, translated: 1, needsTranslation: 0, missingTranslation: 0 },
    syncError: null
});

const revisionId = (menuId: string, version: number): string =>
    `${menuId}#${String(version).padStart(4, "0")}`;

const node = (
    id: string,
    children: EditorNode[] = [],
    extra: Partial<EditorNode> = {}
): EditorNode => ({
    id,
    type: "group",
    title: id.toUpperCase(),
    data: {},
    extensions: {},
    children,
    ...extra
});

const createTree = (): EditorNode[] => [node("a", [node("b")]), node("e")];

const NODE_TYPES: NodeTypeInfo[] = [
    {
        type: "group",
        label: "Group",
        group: "Basic",
        expands: false,
        overridableSettings: []
    }
];

const CONFIGS: NodeTypeConfig[] = [{ type: "group", linkless: true }];

const LANGUAGES: LanguageDto[] = [
    { id: "1", code: "en-US", name: "English (US)" },
    { id: "2", code: "de-DE", name: "Deutsch (de-DE)" }
];

const BUILD: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [
        { menuId: "main", language: "en-US", builtAt: null, error: null },
        { menuId: "main-de", language: "de-DE", builtAt: null, error: null }
    ],
    nodeIssues: {},
    targetTitles: {}
};

const menuIdOf = (options: ISetupOptions): string => (options.copy ? "main-de" : "main");

const createToken = (menuId: string, overrides: Partial<MenuEditToken> = {}): MenuEditToken => ({
    systemStamp: null,
    savedOn: "2026-12-04T10:00:00.000Z",
    latestRevisionId: revisionId(menuId, LATEST_VERSION),
    publishedRevisionId: null,
    ...overrides
});

const createMenu = (
    menuId: string,
    tree: EditorNode[],
    overrides: IMenuOverrides = {}
): MenuRevisionData => ({
    id: overrides.id ?? revisionId(menuId, LATEST_VERSION),
    menuId,
    version: overrides.version ?? LATEST_VERSION,
    status: overrides.status ?? "draft",
    locked: false,
    title: "Main menu",
    language: menuId === "main-de" ? "de-DE" : "en-US",
    tree,
    settings: {},
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null
});

const createDetails = (
    options: ISetupOptions,
    overrides: Partial<IDetailsOverrides> = {}
): MenuDetails => {
    const menuId = menuIdOf(options);
    const copy = options.copy ?? false;
    const publishedRevisionId = options.publishedRevisionId ?? null;
    const viewed = options.revision;
    const latestId = revisionId(menuId, LATEST_VERSION);
    const menu: IMenuOverrides = viewed
        ? {
              id: viewed,
              version: Number(viewed.split("#")[1]),
              status: publishedRevisionId === viewed ? "published" : "draft"
          }
        : { status: publishedRevisionId === latestId ? "published" : "draft" };
    return {
        menu: createMenu(menuId, overrides.tree ?? options.tree ?? createTree(), {
            ...menu,
            ...overrides.menu
        }),
        group: {
            groupId: "group-main",
            rootMenuId: "main",
            slug: "main",
            duplicating: options.duplicating ?? false,
            slugLocked: false
        },
        record: {
            menuId,
            groupId: "group-main",
            source: copy ? "main" : null,
            syncMode: copy ? (options.syncMode ?? "draft") : null
        },
        publishedRevisionId,
        token: createToken(menuId, { publishedRevisionId, ...overrides.token })
    };
};

const revisionItem = (menuId: string, version: number, status: string): MenuRevisionItem => ({
    id: revisionId(menuId, version),
    version,
    status,
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null,
    bySync: false
});

/** Revisions 6 (latest), 5 and 4; the published one has the status `published`. */
const createRevisions = (options: ISetupOptions): MenuRevisionItem[] => {
    const menuId = menuIdOf(options);
    return [6, 5, 4].map(version => {
        const id = revisionId(menuId, version);
        let status = "unpublished";
        if (id === options.publishedRevisionId) {
            status = "published";
        } else if (version === 6) {
            status = "draft";
        }
        return revisionItem(menuId, version, status);
    });
};

const writeResult = (
    menuId: string,
    tree: EditorNode[],
    token: Partial<MenuEditToken>,
    menu: IMenuOverrides = {},
    syncModeChanged: string | null = null
): MenuWriteResult => ({
    menu: createMenu(menuId, tree, menu),
    token: createToken(menuId, token),
    warnings: [],
    syncModeChanged
});

const staleError = (data: Record<string, unknown>): DomainError =>
    new DomainError({
        code: "NavigationMenus/Menu/Stale",
        message: "The navigation menu was changed in the meantime.",
        data
    });

const VALIDATION_ISSUES: NavigationMenuValidationIssue[] = [
    { path: "nodes.b.title", nodeId: "b", code: "required", message: "Required." },
    { path: "title", code: "required", message: "Needs a title." }
];

const validationError = (): DomainError =>
    new DomainError({
        code: "NavigationMenus/Menu/ValidationError",
        message: "Validation failed.",
        data: {
            issues: VALIDATION_ISSUES
        }
    });

describe("MenuEditorPresenter revisions", () => {
    let presenter: Abstraction.Interface;
    let getMenu: Mock;
    let getMenuBuildStatus: Mock;
    let updateMenu: Mock;
    let publishMenu: Mock;
    let unpublishMenu: Mock;
    let deleteMenuRevision: Mock;
    let listMenuRevisions: Mock;
    let notifier: INotifierMocks;
    let store: PendingRevisionIssues.Interface;
    let openRevision: Mock;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        const details = createDetails(options);

        getMenu = vi.fn(async () => Result.ok(details));
        container.registerInstance(GetMenuUseCase, {
            execute: getMenu
        } as unknown as GetMenuUseCase.Interface);
        container.registerInstance(ListNodeTypesUseCase, {
            execute: vi.fn(async () => Result.ok(NODE_TYPES))
        } as unknown as ListNodeTypesUseCase.Interface);
        container.registerInstance(ListNodeFieldsUseCase, {
            execute: vi.fn(async () => Result.ok({ fields: [], layout: [] }))
        } as unknown as ListNodeFieldsUseCase.Interface);
        container.registerInstance(GetMenuCopiesUseCase, {
            execute: vi.fn(async () =>
                Result.ok({ rootMenuId: "main", copies: options.copyItems ?? [] })
            )
        } as unknown as GetMenuCopiesUseCase.Interface);
        getMenuBuildStatus = vi.fn(async () => Result.ok(BUILD));
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: getMenuBuildStatus
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () => Result.ok(LANGUAGES))
        } as unknown as ListLanguagesUseCase.Interface);

        updateMenu = vi.fn();
        container.registerInstance(UpdateMenuUseCase, {
            execute: updateMenu
        } as unknown as UpdateMenuUseCase.Interface);
        publishMenu = vi.fn();
        container.registerInstance(PublishMenuUseCase, {
            execute: publishMenu
        } as unknown as PublishMenuUseCase.Interface);
        unpublishMenu = vi.fn();
        container.registerInstance(UnpublishMenuUseCase, {
            execute: unpublishMenu
        } as unknown as UnpublishMenuUseCase.Interface);
        deleteMenuRevision = vi.fn(async () => Result.ok(true));
        container.registerInstance(DeleteMenuRevisionUseCase, {
            execute: deleteMenuRevision
        } as unknown as DeleteMenuRevisionUseCase.Interface);
        const revisions = options.revisions ?? createRevisions(options);
        listMenuRevisions = vi.fn(async () => Result.ok(revisions));
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: listMenuRevisions
        } as unknown as ListMenuRevisionsUseCase.Interface);

        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
            canEdit: vi.fn(() => true),
            canCreate: vi.fn(() => true),
            canPublish: vi.fn(() => true),
            canUnpublish: vi.fn(() => true),
            canDelete: vi.fn(() => true)
        } as unknown as NavigationMenuPermissions.Interface);
        container.registerInstance(LocalStorage, {
            get: vi.fn(() => undefined),
            set: vi.fn(),
            remove: vi.fn(),
            clear: vi.fn(),
            keys: vi.fn(() => [])
        } as unknown as LocalStorage.Interface);
        container.registerInstance(RebuildMenuUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as RebuildMenuUseCase.Interface);
        container.registerInstance(StopMenuBuildUseCase, {
            execute: vi.fn(async () => Result.ok(true))
        } as unknown as StopMenuBuildUseCase.Interface);
        container.register(MenuBuildMessages).inSingletonScope();
        container.register(BuildStatusPresenter);
        container.registerInstance(PreviewListNodesUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as PreviewListNodesUseCase.Interface);
        container.register(RevisionsPresenter);
        container.register(GeneratedRowsPresenter);
        container.registerInstance(FormModelFactory, createTestFormModelFactory());
        container.register(NodeFormPresenter);
        container.register(ListPreviewPresenter);
        container.registerInstance(LoadMenuSettingsUseCase, {
            execute: vi.fn(async () => Result.ok({ levels: [], fields: [] }))
        } as unknown as LoadMenuSettingsUseCase.Interface);
        container.register(MenuSettingsPresenter);
        registerLanguageCopiesFakes(container);
        registerCopyEditorFakes(container);
        container.register(LanguageCopiesPresenter);
        registerIdentifierFakes(container);
        container.register(DuplicateMenuPresenter);
        PendingRevisionIssuesFeature.register(container);
        container.register(MenuEditorPresenter);
        presenter = container.resolve(Abstraction);
        store = container.resolve(PendingRevisionIssues);
        openRevision = vi.fn();
        presenter.setRevisionOpener(openRevision);
        notifier = {
            success: vi.fn(),
            error: vi.fn(),
            errorWithAction: vi.fn(),
            infoWithAction: vi.fn(),
            copyText: vi.fn(async () => undefined)
        };
        presenter.setNotifier(notifier);
        presenter.setNodeTypeConfigs(CONFIGS);
        await presenter.load({
            menuId: details.menu.menuId,
            revision: options.revision ?? null
        });
        await presenter.revisions.show();
    };

    const loadedTree = (): EditorNode[] => (presenter as unknown as ILoadedTreeState).loadedTree;

    const unsavedEdits = (): Array<string | null> =>
        UnsavedEdits.describe({
            loaded: loadedTree(),
            working: presenter.vm.tree,
            nodeLabel: item => item.title || item.type,
            typeLabel: type => type,
            fieldLabel: fieldId => fieldId
        }).map(edit => edit.nodeId);

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    describe("unpublish", () => {
        it("keeps a dirty working tree, adopts the token and the returned tree as loaded", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            const returned = [...createTree(), node("f")];
            unpublishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        returned,
                        { publishedRevisionId: null },
                        { status: "unpublished" }
                    )
                )
            );
            presenter.updateNode("a", { title: "Start" });
            const working = presenter.vm.tree;
            expect(presenter.build.vm.canRebuild).toBe(true);

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(presenter.build.vm.canRebuild).toBe(false);
            expect(presenter.build.vm.rebuildDisabledReason).toBe("Publish the menu first.");
            expect(unpublishMenu).toHaveBeenCalledWith(
                "main",
                createToken("main", { publishedRevisionId: "main#0006" })
            );
            expect(presenter.vm.dialog).toBeNull();
            expect(presenter.vm.tree).toBe(working);
            expect(loadedTree()).toEqual(returned);
            expect(presenter.vm.dirty).toBe(true);
            expect(unsavedEdits()).toContain("a");
            expect(presenter.vm.publishedRevisionId).toBeNull();
            expect(presenter.vm.status).toBe("unpublished");
            expect(presenter.vm.saving).toBe(false);
        });

        it("keeps the working tree when a newer draft exists", async () => {
            await setup({ publishedRevisionId: "main#0005" });
            unpublishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("x")],
                        { publishedRevisionId: null },
                        { id: "main#0005", version: 5, status: "unpublished" }
                    )
                )
            );
            presenter.updateNode("a", { title: "Start" });
            const working = presenter.vm.tree;
            const loaded = loadedTree();

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.tree).toBe(working);
            expect(loadedTree()).toBe(loaded);
            expect(unsavedEdits()).toEqual(["a"]);
            expect(presenter.vm.publishedRevisionId).toBeNull();
            expect(presenter.vm.status).toBe("draft");
        });

        it("asks before unpublishing an original and shows the unpublished toast", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            unpublishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        createTree(),
                        { publishedRevisionId: null },
                        { status: "unpublished" }
                    )
                )
            );

            await presenter.unpublish();

            const expected: RevisionWriteDialogState = {
                kind: "revisionWrite",
                action: "unpublish",
                title: "Unpublish Main menu?",
                body: "The menu is removed from the website.",
                confirmLabel: "Unpublish",
                revisionId: null,
                version: null
            };
            expect(presenter.vm.dialog).toEqual(expected);
            expect(unpublishMenu).not.toHaveBeenCalled();

            await presenter.confirmRevisionWrite();

            expect(presenter.vm.dialog).toBeNull();
            expect(unpublishMenu).toHaveBeenCalledTimes(1);
            expect(notifier.success).toHaveBeenCalledWith("Main menu unpublished.");
            expect(notifier.infoWithAction).not.toHaveBeenCalled();
        });

        it("tells an original with copies that the copies stay published", async () => {
            await setup({ publishedRevisionId: "main#0006", copyItems: [copyItem("main-de")] });

            await presenter.unpublish();

            const dialog = presenter.vm.dialog;
            expect(dialog?.kind === "revisionWrite" && dialog.body).toBe(
                "The menu is removed from the website. Its language copies stay published."
            );
        });

        it("says nothing about copies when the original has only draft copies", async () => {
            const draftCopy: MenuCopyItem = { ...copyItem("main-de"), status: "draft" };
            await setup({ publishedRevisionId: "main#0006", copyItems: [draftCopy] });

            await presenter.unpublish();

            const dialog = presenter.vm.dialog;
            expect(dialog?.kind === "revisionWrite" && dialog.body).toBe(
                "The menu is removed from the website."
            );
        });

        it("says nothing about copies when the original has none", async () => {
            await setup({ publishedRevisionId: "main#0006" });

            await presenter.unpublish();

            const dialog = presenter.vm.dialog;
            expect(dialog?.kind === "revisionWrite" && dialog.body).toBe(
                "The menu is removed from the website."
            );
        });

        it("says nothing about copies when a copy is unpublished", async () => {
            await setup({
                copy: true,
                syncMode: "manual",
                publishedRevisionId: "main-de#0006",
                copyItems: [copyItem("main-de")]
            });

            await presenter.unpublish();

            const dialog = presenter.vm.dialog;
            expect(dialog?.kind === "revisionWrite" && dialog.body).toBe(
                "The menu is removed from the website."
            );
        });

        it("shows no unpublished toast when the unpublish fails", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            unpublishMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "publish" })));

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(notifier.success).not.toHaveBeenCalled();
        });

        it("makes no call when the unpublish of an original is cancelled", async () => {
            await setup({ publishedRevisionId: "main#0006" });

            await presenter.unpublish();
            presenter.cancelDialog();
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.dialog).toBeNull();
            expect(unpublishMenu).not.toHaveBeenCalled();
            expect(notifier.success).not.toHaveBeenCalled();
        });

        it("asks once on a publishWhenTranslated copy, naming the switch, and shows both toasts", async () => {
            await setup({
                copy: true,
                syncMode: "publishWhenTranslated",
                publishedRevisionId: "main-de#0006"
            });
            unpublishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main-de",
                        createTree(),
                        { publishedRevisionId: null },
                        { status: "unpublished" },
                        "draft"
                    )
                )
            );

            await presenter.unpublish();

            const expected: RevisionWriteDialogState = {
                kind: "revisionWrite",
                action: "unpublish",
                title: "Unpublish Main menu?",
                body: "The menu is removed from the website. Its sync mode switches to Draft.",
                confirmLabel: "Unpublish",
                revisionId: null,
                version: null
            };
            expect(presenter.vm.dialog).toEqual(expected);
            expect(unpublishMenu).not.toHaveBeenCalled();

            await presenter.confirmRevisionWrite();

            expect(presenter.vm.dialog).toBeNull();
            expect(unpublishMenu).toHaveBeenCalledTimes(1);
            expect(unpublishMenu).toHaveBeenCalledWith(
                "main-de",
                createToken("main-de", { publishedRevisionId: "main-de#0006" })
            );
            expect(notifier.success).toHaveBeenCalledWith("Main menu unpublished.");
            expect(notifier.infoWithAction).toHaveBeenCalledWith(
                "Sync mode is now Draft",
                "Unpublishing stopped automatic publishing for Deutsch (de-DE).",
                expect.objectContaining({ text: "Change mode" })
            );
        });

        it("makes no call when the unpublish of a publishing copy is cancelled", async () => {
            await setup({ copy: true, syncMode: "publish", publishedRevisionId: "main-de#0006" });

            await presenter.unpublish();
            presenter.cancelDialog();
            await presenter.confirmRevisionWrite();

            expect(unpublishMenu).not.toHaveBeenCalled();
        });

        it("is refused while the group is duplicating", async () => {
            await setup({ publishedRevisionId: "main#0006", duplicating: true });

            await presenter.unpublish();

            expect(presenter.vm.dialog).toBeNull();
            expect(unpublishMenu).not.toHaveBeenCalled();
        });

        it("opens the stale dialog without edits from a clean editor", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            unpublishMenu.mockResolvedValueOnce(Result.fail(staleError({ cause: "publish" })));

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.dialog).toEqual({
                kind: "stale",
                cause: "publish",
                text: {
                    title: "This menu changed",
                    description: {
                        before: "This menu was published or unpublished after you opened it. Reload to see the current version, then try again.",
                        time: null,
                        after: ""
                    }
                },
                edits: []
            });
            expect(presenter.vm.saving).toBe(false);
        });
    });

    describe("publishRevision", () => {
        it("rolls back to revision 5 and keeps the working tree and the unsaved edits", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("x")],
                        { publishedRevisionId: "main#0005" },
                        { id: "main#0005", version: 5, status: "published" }
                    )
                )
            );
            presenter.updateNode("a", { title: "Start" });
            const working = presenter.vm.tree;
            const loaded = loadedTree();

            await presenter.publishRevision("main#0005", 5);

            const expected: RevisionWriteDialogState = {
                kind: "revisionWrite",
                action: "rollback",
                title: "Roll back to revision 5?",
                body: "The live menu is replaced with revision 5. Later revisions stay in the list.",
                confirmLabel: "Roll back",
                revisionId: "main#0005",
                version: 5
            };
            expect(presenter.vm.dialog).toEqual(expected);
            expect(publishMenu).not.toHaveBeenCalled();

            await presenter.confirmRevisionWrite();

            expect(notifier.success).toHaveBeenCalledWith("Rolled back to revision 5.");
            expect(notifier.infoWithAction).not.toHaveBeenCalled();
            expect(publishMenu).toHaveBeenCalledWith(
                "main#0005",
                createToken("main", { publishedRevisionId: "main#0006" })
            );
            expect(presenter.vm.dialog).toBeNull();
            expect(presenter.vm.tree).toBe(working);
            expect(loadedTree()).toBe(loaded);
            expect(presenter.vm.dirty).toBe(true);
            expect(unsavedEdits()).toEqual(["a"]);
            expect(presenter.vm.publishedRevisionId).toBe("main#0005");
            expect(presenter.vm.status).toBe("changesPending");
            expect(updateMenu).not.toHaveBeenCalled();
        });

        it("a rollback to the latest revision keeps an unsaved title and setting, still dirty", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            // The written revision is the latest: its title and settings become the loaded values.
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("x")],
                        { publishedRevisionId: "main#0005", latestRevisionId: "main#0005" },
                        { id: "main#0005", version: 5, status: "published" }
                    )
                )
            );
            presenter.setTitle("Header");
            presenter.setMenuSetting("baseUrl", "https://b.io");

            await presenter.publishRevision("main#0005", 5);
            await presenter.confirmRevisionWrite();

            expect(publishMenu).toHaveBeenCalledTimes(1);
            expect(updateMenu).not.toHaveBeenCalled();
            expect(presenter.draft.title).toBe("Header");
            expect(presenter.draft.settings.baseUrl).toBe("https://b.io");
            expect(presenter.vm.title).toBe("Header");
            expect(presenter.vm.dirty).toBe(true);
            expect(presenter.vm.publishedRevisionId).toBe("main#0005");
        });

        it("publishes the latest revision on a publish copy, saving first, without a dialog", async () => {
            await setup({ copy: true, syncMode: "publish" });
            updateMenu.mockImplementation(async (input: UpdateMenuInput) =>
                Result.ok(
                    writeResult(input.menuId, input.tree, { savedOn: "2026-12-05T09:30:00.000Z" })
                )
            );
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main-de",
                        createTree(),
                        { publishedRevisionId: "main-de#0006" },
                        { status: "published" }
                    )
                )
            );
            presenter.updateNode("a", { title: "Start" });

            await presenter.publishRevision("main-de#0006", 6);

            expect(presenter.vm.dialog).toBeNull();
            expect(notifier.success).toHaveBeenCalledWith("Menu published.");
            expect(notifier.success).not.toHaveBeenCalledWith("Rolled back to revision 6.");
            expect(updateMenu).toHaveBeenCalledTimes(1);
            expect(publishMenu).toHaveBeenCalledWith(
                "main-de#0006",
                createToken("main-de", { savedOn: "2026-12-05T09:30:00.000Z" })
            );
            expect(updateMenu.mock.invocationCallOrder[0]).toBeLessThan(
                publishMenu.mock.invocationCallOrder[0]
            );
        });

        it("asks first on a publish copy, then rolls back to revision 5", async () => {
            await setup({ copy: true, syncMode: "publish", publishedRevisionId: "main-de#0006" });
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main-de",
                        createTree(),
                        { publishedRevisionId: "main-de#0005" },
                        { id: "main-de#0005", version: 5, status: "published" },
                        "draft"
                    )
                )
            );

            await presenter.publishRevision("main-de#0005", 5);

            const expected: RevisionWriteDialogState = {
                kind: "revisionWrite",
                action: "rollback",
                title: "Roll back to revision 5?",
                body: "The live menu is replaced with revision 5. Later revisions stay in the list. Its sync mode switches to Draft.",
                confirmLabel: "Roll back",
                revisionId: "main-de#0005",
                version: 5
            };
            expect(presenter.vm.dialog).toEqual(expected);
            expect(publishMenu).not.toHaveBeenCalled();

            await presenter.confirmRevisionWrite();

            expect(publishMenu).toHaveBeenCalledTimes(1);
            expect(publishMenu).toHaveBeenCalledWith(
                "main-de#0005",
                createToken("main-de", { publishedRevisionId: "main-de#0006" })
            );
            expect(presenter.vm.status).toBe("changesPending");
            expect(notifier.success).toHaveBeenCalledWith("Rolled back to revision 5.");
            expect(notifier.infoWithAction).toHaveBeenCalledWith(
                "Sync mode is now Draft",
                "Rolling back to revision 5 stopped automatic publishing for Deutsch (de-DE).",
                expect.objectContaining({ text: "Change mode" })
            );
        });

        it("keeps the viewed tree and status in a revision view when another revision is written", async () => {
            await setup({ revision: "main#0005", publishedRevisionId: "main#0006" });
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("x")],
                        { publishedRevisionId: "main#0004" },
                        { id: "main#0004", version: 4, status: "published" }
                    )
                )
            );
            unpublishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("y")],
                        { publishedRevisionId: null },
                        { id: "main#0004", version: 4, status: "unpublished" }
                    )
                )
            );
            const viewed = presenter.vm.tree;

            await presenter.publishRevision("main#0004", 4);
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.viewingRevision?.status).toBe("draft");
            expect(presenter.vm.publishedRevisionId).toBe("main#0004");

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.tree).toBe(viewed);
            expect(presenter.vm.dirty).toBe(false);
            expect(presenter.vm.viewingRevision?.status).toBe("draft");
            expect(presenter.vm.publishedRevisionId).toBeNull();
        });

        it("shows the viewed revision's new status after its unpublish", async () => {
            await setup({ revision: "main#0005", publishedRevisionId: "main#0005" });
            unpublishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("y")],
                        { publishedRevisionId: null },
                        { id: "main#0005", version: 5, status: "unpublished" }
                    )
                )
            );
            const viewed = presenter.vm.tree;

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.viewingRevision?.status).toBe("unpublished");
            expect(presenter.vm.tree).toBe(viewed);
            expect(presenter.vm.publishedRevisionId).toBeNull();
        });

        it("shows the viewed live revision as unpublished after another revision is published", async () => {
            await setup({ revision: "main#0004", publishedRevisionId: "main#0004" });
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("x")],
                        { publishedRevisionId: "main#0006" },
                        { status: "published" }
                    )
                )
            );
            const viewed = presenter.vm.tree;

            expect(presenter.vm.status).toBe("published");

            await presenter.publishRevision("main#0006", 6);
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.viewingRevision?.status).toBe("unpublished");
            expect(presenter.vm.status).toBe("unpublished");
            expect(presenter.vm.tree).toBe(viewed);
        });

        it("asks before publishing the latest revision from an older one and publishes it in place", async () => {
            await setup({ revision: "main#0005", publishedRevisionId: "main#0004" });
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        [node("x")],
                        { publishedRevisionId: "main#0006" },
                        { status: "published" }
                    )
                )
            );
            const headerPublish = vi.spyOn(presenter, "publish");
            const viewed = presenter.vm.tree;

            expect(presenter.vm.publishDisabledReason).toBe("Open the latest revision to publish.");

            await presenter.publishRevision("main#0006", 6);

            const expected: RevisionWriteDialogState = {
                kind: "revisionWrite",
                action: "publish",
                title: "Publish revision 6?",
                body: "The live menu is replaced with revision 6.",
                confirmLabel: "Publish",
                revisionId: "main#0006",
                version: 6
            };
            expect(presenter.vm.dialog).toEqual(expected);
            expect(headerPublish).not.toHaveBeenCalled();
            expect(publishMenu).not.toHaveBeenCalled();

            await presenter.confirmRevisionWrite();

            expect(headerPublish).not.toHaveBeenCalled();
            expect(updateMenu).not.toHaveBeenCalled();
            expect(publishMenu).toHaveBeenCalledTimes(1);
            expect(publishMenu).toHaveBeenCalledWith(
                "main#0006",
                createToken("main", { publishedRevisionId: "main#0004" })
            );
            expect(notifier.success).toHaveBeenCalledWith("Revision 6 published.");
            expect(notifier.success).not.toHaveBeenCalledWith("Menu published.");
            expect(notifier.success).not.toHaveBeenCalledWith("Rolled back to revision 6.");
            expect(presenter.vm.viewingRevision?.id).toBe("main#0005");
            expect(presenter.vm.tree).toBe(viewed);
            expect(presenter.vm.publishedRevisionId).toBe("main#0006");
            expect(presenter.vm.publishDisabledReason).toBe("Open the latest revision to publish.");
        });

        it("names no Draft switch when a publish copy publishes its latest revision from an older one", async () => {
            await setup({
                copy: true,
                syncMode: "publish",
                revision: "main-de#0005",
                publishedRevisionId: "main-de#0004"
            });
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main-de",
                        createTree(),
                        { publishedRevisionId: "main-de#0006" },
                        { status: "published" }
                    )
                )
            );

            await presenter.publishRevision("main-de#0006", 6);

            expect(presenter.vm.dialog).toMatchObject({
                kind: "revisionWrite",
                action: "publish",
                body: "The live menu is replaced with revision 6."
            });

            await presenter.confirmRevisionWrite();

            expect(publishMenu).toHaveBeenCalledWith(
                "main-de#0006",
                createToken("main-de", { publishedRevisionId: "main-de#0004" })
            );
            expect(notifier.success).toHaveBeenCalledWith("Revision 6 published.");
            expect(notifier.infoWithAction).not.toHaveBeenCalled();
            expect(presenter.vm.syncMode).toBe("publish");
        });

        it("shows only the pointer toast when the latest revision's publish from an older one is rejected", async () => {
            await setup({ revision: "main#0005", publishedRevisionId: "main#0004" });
            publishMenu.mockResolvedValue(Result.fail(validationError()));
            presenter.select("e");
            const focusBefore = presenter.nodeFormFocus.focusRequest?.token ?? 0;

            await presenter.publishRevision("main#0006", 6);
            await presenter.confirmRevisionWrite();

            expect(notifier.error).not.toHaveBeenCalled();
            expect(notifier.errorWithAction).toHaveBeenCalledWith(
                "Validation failed. Revision 6 has errors, so it can't be published. Open it to see them.",
                expect.objectContaining({ text: "Open revision 6" })
            );
            expect(notifier.success).not.toHaveBeenCalled();
            expect(presenter.vm.nodeIssues).toEqual({});
            expect(presenter.vm.generalIssues).toEqual([]);
            expect(presenter.vm.menuIssues.title).toBeNull();
            expect(presenter.vm.selectedId).toBe("e");
            expect(presenter.nodeFormFocus.focusRequest?.token ?? 0).toBe(focusBefore);
            expect(presenter.vm.saving).toBe(false);
        });

        it("takes the Draft mode from the result, so a rollback after an unpublish names no switch", async () => {
            await setup({ copy: true, syncMode: "publish", publishedRevisionId: "main-de#0006" });
            unpublishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main-de",
                        createTree(),
                        { publishedRevisionId: null },
                        { status: "unpublished" },
                        "draft"
                    )
                )
            );
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main-de",
                        createTree(),
                        { publishedRevisionId: "main-de#0005" },
                        { id: "main-de#0005", version: 5, status: "published" }
                    )
                )
            );

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.syncMode).toBe("draft");

            await presenter.publishRevision("main-de#0005", 5);

            expect(presenter.vm.dialog).toMatchObject({
                kind: "revisionWrite",
                body: "The live menu is replaced with revision 5. Later revisions stay in the list."
            });

            await presenter.confirmRevisionWrite();

            expect(presenter.vm.dialog).toBeNull();
            expect(publishMenu).toHaveBeenCalledWith(
                "main-de#0005",
                createToken("main-de", { publishedRevisionId: null })
            );
            expect(notifier.infoWithAction).toHaveBeenCalledTimes(1);
        });

        it("takes the Draft mode from a rollback, so the next unpublish names no switch", async () => {
            await setup({ copy: true, syncMode: "publish", publishedRevisionId: "main-de#0006" });
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main-de",
                        createTree(),
                        { publishedRevisionId: "main-de#0005" },
                        { id: "main-de#0005", version: 5, status: "published" },
                        "draft"
                    )
                )
            );
            unpublishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main-de",
                        createTree(),
                        { publishedRevisionId: null },
                        { id: "main-de#0005", version: 5, status: "unpublished" }
                    )
                )
            );

            await presenter.publishRevision("main-de#0005", 5);
            await presenter.confirmRevisionWrite();
            await presenter.unpublish();

            expect(presenter.vm.dialog).toMatchObject({
                kind: "revisionWrite",
                body: "The menu is removed from the website."
            });

            await presenter.confirmRevisionWrite();

            expect(presenter.vm.dialog).toBeNull();
            expect(unpublishMenu).toHaveBeenCalledTimes(1);
            expect(presenter.vm.syncMode).toBe("draft");
        });

        it("makes no call when a rollback is cancelled", async () => {
            await setup({ publishedRevisionId: "main#0006" });

            await presenter.publishRevision("main#0005", 5);
            presenter.cancelDialog();
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.dialog).toBeNull();
            expect(publishMenu).not.toHaveBeenCalled();
            expect(notifier.success).not.toHaveBeenCalled();
        });

        it("makes no call when the group starts duplicating behind the rollback dialog", async () => {
            await setup({ copy: true, syncMode: "publish", publishedRevisionId: "main-de#0006" });

            await presenter.publishRevision("main-de#0005", 5);
            expect(presenter.vm.dialog?.kind).toBe("revisionWrite");
            runInAction(() => {
                const state = presenter as unknown as IGroupState;
                state.group = state.group ? { ...state.group, duplicating: true } : null;
            });

            await presenter.confirmRevisionWrite();

            expect(presenter.vm.dialog).toBeNull();
            expect(publishMenu).not.toHaveBeenCalled();
        });

        it("refuses a rollback while the group is duplicating", async () => {
            await setup({ publishedRevisionId: "main#0006", duplicating: true });

            await presenter.publishRevision("main#0005", 5);

            expect(presenter.vm.dialog).toBeNull();
            expect(publishMenu).not.toHaveBeenCalled();
        });

        it("offers no rollback on an older revision that was never live", async () => {
            await setup({
                publishedRevisionId: "main#0006",
                revisions: [
                    revisionItem("main", 6, "published"),
                    revisionItem("main", 5, "draft"),
                    revisionItem("main", 4, "unpublished")
                ]
            });

            await presenter.publishRevision("main#0005", 5);

            expect(presenter.vm.dialog).toBeNull();
            expect(publishMenu).not.toHaveBeenCalled();
        });

        it("does not map the issues of a rejected rollback onto the latest tree", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            publishMenu.mockResolvedValue(Result.fail(validationError()));
            presenter.select("e");
            const focusBefore = presenter.nodeFormFocus.focusRequest?.token ?? 0;

            await presenter.publishRevision("main#0005", 5);
            await presenter.confirmRevisionWrite();

            expect(notifier.error).not.toHaveBeenCalled();
            expect(notifier.errorWithAction).toHaveBeenCalledWith(
                "Validation failed. Revision 5 has errors, so it can't be rolled back to. Open it to see them.",
                expect.objectContaining({ text: "Open revision 5" })
            );
            expect(presenter.vm.nodeIssues).toEqual({});
            expect(presenter.vm.generalIssues).toEqual([]);
            expect(presenter.vm.menuIssues.title).toBeNull();
            expect(presenter.vm.selectedId).toBe("e");
            expect(presenter.nodeFormFocus.focusRequest?.token ?? 0).toBe(focusBefore);
        });

        it("keeps the issue mapping for a rejected unpublish", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            unpublishMenu.mockResolvedValue(Result.fail(validationError()));

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(presenter.vm.nodeIssues).toHaveProperty("b");
        });

        it("keeps the issues of a refused publish and opens the latest revision from the toast", async () => {
            await setup({ revision: "main#0005", publishedRevisionId: "main#0004" });
            publishMenu.mockResolvedValue(Result.fail(validationError()));

            await presenter.publishRevision("main#0006", 6);
            await presenter.confirmRevisionWrite();
            expect(openRevision).not.toHaveBeenCalled();

            const action: EditorNotifierAction = notifier.errorWithAction.mock.calls[0][1];
            action.onClick();

            expect(openRevision).toHaveBeenCalledWith(null);
            expect(store.take("main#0006")).toEqual(VALIDATION_ISSUES);
        });

        it("keeps the issues of a refused rollback and opens that revision from the toast", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            publishMenu.mockResolvedValue(Result.fail(validationError()));

            await presenter.publishRevision("main#0005", 5);
            await presenter.confirmRevisionWrite();
            const action: EditorNotifierAction = notifier.errorWithAction.mock.calls[0][1];
            action.onClick();

            expect(openRevision).toHaveBeenCalledWith("main#0005");
            expect(store.take("main#0005")).toEqual(VALIDATION_ISSUES);
        });

        it("shows no pointer for a rejected unpublish from an older revision", async () => {
            await setup({ revision: "main#0005", publishedRevisionId: "main#0004" });
            unpublishMenu.mockResolvedValue(Result.fail(validationError()));

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(notifier.error).toHaveBeenCalledWith("Validation failed.");
            expect(notifier.errorWithAction).not.toHaveBeenCalled();
        });

        it("clears the kept issues after a successful rollback", async () => {
            await setup({ publishedRevisionId: "main#0006" });
            store.put("main#0005", VALIDATION_ISSUES);
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        createTree(),
                        { publishedRevisionId: "main#0005" },
                        { id: "main#0005", version: 5, status: "published" }
                    )
                )
            );

            await presenter.publishRevision("main#0005", 5);
            await presenter.confirmRevisionWrite();

            expect(notifier.success).toHaveBeenCalledWith("Rolled back to revision 5.");
            expect(store.take("main#0005")).toBeNull();
        });

        it("refuses the published revision", async () => {
            await setup({ publishedRevisionId: "main#0005" });

            await presenter.publishRevision("main#0005", 5);

            expect(publishMenu).not.toHaveBeenCalled();
        });
    });

    describe("opening a revision with kept issues", () => {
        it("applies the kept issues of the loaded revision and clears them", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            const focusBefore = presenter.nodeFormFocus.focusRequest?.token ?? 0;
            store.put("main#0006", VALIDATION_ISSUES);

            await presenter.load({ menuId: "main", revision: null });

            expect(presenter.vm.nodeIssues).toHaveProperty("b");
            expect(presenter.vm.menuIssues.title).toBe("Needs a title.");
            expect(presenter.vm.selectedId).toBe("b");
            expect(presenter.nodeFormFocus.focusRequest?.token ?? 0).toBe(focusBefore + 1);
            expect(presenter.nodeFormFocus.focusRequest).toEqual({
                target: "b",
                token: focusBefore + 1
            });
            expect(presenter.menuSettings.vm.open).toBe(false);
            expect(notifier.error).not.toHaveBeenCalled();
            expect(store.take("main#0006")).toBeNull();
        });

        it("offers Menu settings in a toast when the kept issues are in nodes and settings", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            store.put("main#0006", VALIDATION_ISSUES);

            await presenter.load({ menuId: "main", revision: null });

            expect(notifier.errorWithAction).toHaveBeenCalledTimes(1);
            const action: EditorNotifierAction = notifier.errorWithAction.mock.calls[0][1];
            expect(notifier.errorWithAction.mock.calls[0][0]).toBe(
                "Fix the errors in Menu settings before saving."
            );
            expect(presenter.menuSettings.vm.open).toBe(false);
            action.onClick();
            expect(presenter.menuSettings.vm.open).toBe(true);
        });

        it("opens a node form focus request on the first flagged node of the opened revision", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            const focusBefore = presenter.nodeFormFocus.focusRequest?.token ?? 0;
            store.put("main#0006", VALIDATION_ISSUES);

            await presenter.load({ menuId: "main", revision: null });

            expect(presenter.nodeFormFocus.focusRequest).toEqual({
                target: "b",
                token: focusBefore + 1
            });
        });

        it("keeps the opened focus request on a click before the node form tried it", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            const focusBefore = presenter.nodeFormFocus.focusRequest?.token ?? 0;
            store.put("main#0006", VALIDATION_ISSUES);
            await presenter.load({ menuId: "main", revision: null });

            presenter.nodeFormFocus.focusInterrupted();

            expect(presenter.nodeFormFocus.focusTried).toBe(false);
            expect(presenter.nodeFormFocus.focusRequest).toEqual({
                target: "b",
                token: focusBefore + 1
            });
        });

        it("ends the opened focus request once the node form handled it", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            store.put("main#0006", VALIDATION_ISSUES);
            await presenter.load({ menuId: "main", revision: null });

            presenter.nodeFormFocus.focusAttempted();
            presenter.nodeFormFocus.focusHandled();

            expect(presenter.nodeFormFocus.focusRequest).toBeNull();
        });

        it("shows the kept issues of an older revision read-only", async () => {
            await setup({ revision: "main#0005", publishedRevisionId: "main#0004" });
            store.put("main#0005", VALIDATION_ISSUES);

            await presenter.load({ menuId: "main", revision: "main#0005" });

            expect(presenter.vm.readOnly).toBe(true);
            expect(presenter.vm.nodeIssues).toHaveProperty("b");
            expect(presenter.vm.selectedId).toBe("b");
        });

        it("opens Menu settings when the kept issues are in the settings only", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            store.put("main#0006", [VALIDATION_ISSUES[1]]);

            await presenter.load({ menuId: "main", revision: null });

            expect(presenter.vm.nodeIssues).toEqual({});
            expect(presenter.vm.menuIssues.title).toBe("Needs a title.");
            expect(presenter.menuSettings.vm.open).toBe(true);
            expect(presenter.nodeFormFocus.focusRequest).toBeNull();
            expect(notifier.errorWithAction).not.toHaveBeenCalled();
        });

        it("applies nothing from issues kept for another revision and drops them", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            const focusBefore = presenter.nodeFormFocus.focusRequest?.token ?? 0;
            store.put("main#0005", VALIDATION_ISSUES);

            await presenter.load({ menuId: "main", revision: null });

            expect(presenter.vm.nodeIssues).toEqual({});
            expect(presenter.vm.menuIssues.title).toBeNull();
            expect(presenter.nodeFormFocus.focusRequest?.token ?? 0).toBe(focusBefore);
            expect(presenter.nodeFormFocus.focusRequest).toBeNull();
            expect(store.take("main#0005")).toBeNull();
        });

        it("forgets the opened issues on the next load", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            store.put("main#0006", VALIDATION_ISSUES);
            await presenter.load({ menuId: "main", revision: null });

            await presenter.load({ menuId: "main", revision: null });

            expect(presenter.nodeFormFocus.focusRequest).toBeNull();
            expect(presenter.vm.nodeIssues).toEqual({});
        });
    });

    describe("header writes", () => {
        it("clears the kept issues after a successful save", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            store.put("main#0005", VALIDATION_ISSUES);
            updateMenu.mockResolvedValue(
                Result.ok(writeResult("main", createTree(), { publishedRevisionId: "main#0004" }))
            );
            presenter.updateNode("a", { title: "Start" });

            const saved = await presenter.save();

            expect(saved).toBe(true);
            expect(store.take("main#0005")).toBeNull();
        });

        it("clears the kept issues after a successful publish", async () => {
            await setup({ publishedRevisionId: "main#0004" });
            store.put("main#0005", VALIDATION_ISSUES);
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        createTree(),
                        { publishedRevisionId: "main#0006" },
                        { id: "main#0006", version: 6, status: "published" }
                    )
                )
            );

            await presenter.publish();

            expect(publishMenu).toHaveBeenCalledTimes(1);
            expect(store.take("main#0005")).toBeNull();
        });
    });

    describe("revision delete confirm", () => {
        it("closes on a load and on dispose", async () => {
            await setup();
            const [row] = presenter.revisions.vm.rows;
            expect(row).toBeDefined();

            presenter.revisions.askDelete(row);
            expect(presenter.revisions.vm.deleteConfirm?.revisionId).toBe(row.id);
            await presenter.load({ menuId: "main", revision: null });
            expect(presenter.revisions.vm.deleteConfirm).toBeNull();

            await presenter.revisions.show();
            const [shown] = presenter.revisions.vm.rows;
            presenter.revisions.askDelete(shown);
            expect(presenter.revisions.vm.deleteConfirm).not.toBeNull();
            presenter.dispose();
            expect(presenter.revisions.vm.deleteConfirm).toBeNull();
            expect(presenter.revisions.vm.open).toBe(false);
        });
    });

    describe("deleteRevision", () => {
        it("resolves the new latest after deleting the latest revision from a revision view", async () => {
            await setup({ revision: "main#0005" });
            expect(presenter.vm.readOnly).toBe(true);
            await presenter.revisions.show();
            getMenu.mockResolvedValueOnce(
                Result.ok(
                    createDetails(
                        { revision: "main#0005" },
                        { token: { latestRevisionId: "main#0005" } }
                    )
                )
            );
            listMenuRevisions.mockResolvedValue(
                Result.ok([
                    revisionItem("main", 5, "draft"),
                    revisionItem("main", 4, "unpublished")
                ])
            );

            const outcome = await presenter.deleteRevision("main#0006");

            expect(outcome).toBe("deleted");
            expect(getMenu).toHaveBeenLastCalledWith("main", "main#0005");
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(2);
            expect(presenter.revisions.vm.open).toBe(true);
            expect(presenter.vm.viewingRevision).toBeNull();
            expect(presenter.vm.readOnly).toBe(false);
            expect(presenter.vm.latestRevisionId).toBe("main#0005");

            const token = createToken("main", { latestRevisionId: "main#0005" });
            publishMenu.mockResolvedValue(
                Result.ok(
                    writeResult(
                        "main",
                        createTree(),
                        { latestRevisionId: "main#0005", publishedRevisionId: "main#0004" },
                        { id: "main#0004", version: 4, status: "published" }
                    )
                )
            );

            await presenter.publishRevision("main#0004", 4);
            await presenter.confirmRevisionWrite();

            expect(publishMenu).toHaveBeenCalledWith("main#0004", token);
            expect(presenter.vm.publishedRevisionId).toBe("main#0004");
        });

        it("reads nothing again when a delete of the latest ends after dispose", async () => {
            await setup({ revision: "main#0005" });
            let finish: () => void = () => undefined;
            deleteMenuRevision.mockImplementationOnce(
                () =>
                    new Promise(resolve => {
                        finish = () => resolve(Result.ok(true));
                    })
            );

            const deleting = presenter.deleteRevision("main#0006");
            presenter.dispose();
            finish();

            expect(await deleting).toBe("deleted");
            expect(getMenu).toHaveBeenCalledTimes(1);
            expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
        });

        it("deletes an older revision and reads the list again", async () => {
            await setup();
            listMenuRevisions.mockClear();

            const outcome = await presenter.deleteRevision("main#0004");

            expect(outcome).toBe("deleted");
            expect(getMenu).toHaveBeenCalledTimes(1);
            expect(listMenuRevisions).toHaveBeenCalledTimes(1);
        });

        it("makes no call for the current revision", async () => {
            await setup();

            const outcome = await presenter.deleteRevision("main#0006");

            expect(outcome).toBe("failed");
            expect(deleteMenuRevision).not.toHaveBeenCalled();
        });

        it("makes no call for the viewed revision", async () => {
            await setup({ revision: "main#0005" });

            const outcome = await presenter.deleteRevision("main#0005");

            expect(outcome).toBe("failed");
            expect(deleteMenuRevision).not.toHaveBeenCalled();
        });

        it("shows a delete error in the revisions and never the stale dialog", async () => {
            await setup();
            deleteMenuRevision.mockResolvedValueOnce(Result.fail(staleError({ cause: "editor" })));

            const outcome = await presenter.deleteRevision("main#0004");

            expect(outcome).toBe("failed");
            expect(presenter.revisions.vm.error).toBe(
                "The navigation menu was changed in the meantime."
            );
            expect(presenter.vm.dialog).toBeNull();
            expect(presenter.vm.saving).toBe(false);
        });
    });
});
