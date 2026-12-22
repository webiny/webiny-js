import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { autorun } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyFlags } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuRecordData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions/index.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions/index.js";
import type { CreateMenuCopyInput } from "~/admin/features/CreateMenuCopy/abstractions/index.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { RestoreMenuNodesUseCase } from "~/admin/features/RestoreMenuNodes/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import type { UpdateMenuInput } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/DetachCopyPresenter.js";
import { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/DeleteMenuPresenter.js";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions/index.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import type { CopyLineVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import { CopyEditorPresenter } from "./CopyEditor/CopyEditorPresenter.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { EditorNotifierAction } from "./EditorNotifier.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

interface ISetupOptions {
    /** Opens the German copy instead of the original. */
    copy?: boolean;
    syncMode?: SyncMode;
    /** The build status lists the original; false leaves only the copy's entry. */
    rootInBuild?: boolean;
    /** The open menu has a published revision; defaults to `copy`. */
    published?: boolean;
    /** The copy's status in the copies answer (the latest revision's); defaults to published. */
    copyStatus?: string;
    /** The copy's flagged node counts of the saved revision. */
    flags?: MenuCopyFlags;
    /** The group is being duplicated. */
    duplicating?: boolean;
    /** The loaded tree; one node by default. */
    tree?: EditorNode[];
    /** The load's build status shows a running build; the next read shows it ended. */
    building?: boolean;
    /** The user may edit menus; defaults to true. */
    canEdit?: boolean;
}

interface IDeferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
}

interface INotifierMocks extends EditorNotifier {
    success: Mock;
    error: Mock;
    info: Mock;
    errorWithAction: Mock<(message: string, action: EditorNotifierAction) => void>;
    infoWithAction: Mock<(title: string, message: string, action: EditorNotifierAction) => void>;
    copyText: Mock;
}

const PUBLISHED_DE = "main-de#0002";

const NODE_TYPES: NodeTypeInfo[] = [
    {
        type: "group",
        label: "Group",
        group: "Basic",
        languageAware: false,
        expands: false,
        overridableSettings: []
    }
];

const CONFIGS: NodeTypeConfig[] = [{ type: "group", linkless: true }];

const LANGUAGES: LanguageDto[] = [
    { id: "1", code: "en-US", name: "English (US)" },
    { id: "2", code: "de-DE", name: "Deutsch" },
    { id: "3", code: "fr-FR", name: "Français" }
];

const createTree = (): EditorNode[] => [
    { id: "a", type: "group", title: "A", data: {}, extensions: {}, children: [] }
];

const groupNode = (
    id: string,
    title: string,
    flags: Partial<EditorNode> = {},
    children: EditorNode[] = []
): EditorNode => ({
    id,
    type: "group",
    title,
    data: {},
    extensions: {},
    children,
    sourceNodeId: `source-${id}`,
    ...flags
});

/**
 * "kontakt" matches c1, c3 and n4; c2, p2 and n4 need translation; t1 is a tombstone. Under the
 * Flagged filter with that search only n4 matches both.
 */
const createReviewTree = (): EditorNode[] => [
    groupNode("p1", "Produkte", {}, [
        groupNode("c1", "Kontakt"),
        groupNode("c2", "Preise", { needsTranslation: true })
    ]),
    groupNode("p2", "Service", { needsTranslation: true }, [groupNode("c3", "Kontakt")]),
    groupNode("n4", "Kontakt Formular", { needsTranslation: true }),
    groupNode("t1", "Alt", { excludedFromSync: true })
];

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

const staleError = (): DomainError =>
    new DomainError({
        code: "NavigationMenus/Menu/Stale",
        message: "The navigation menu was changed in the meantime.",
        data: { cause: "editor" }
    });

const createBuild = (rootInBuild: boolean, building = false): MenuBuildStatus => {
    const copy = { menuId: "main-de", language: "de-DE", builtAt: null, error: null };
    const root = { menuId: "main", language: "en-US", builtAt: null, error: null };
    return {
        building,
        outdated: false,
        stopReason: null,
        slugConflict: false,
        languages: rootInBuild ? [root, copy] : [copy],
        nodeIssues: {},
        targetTitles: {}
    };
};

const createToken = (menuId: string, publishedRevisionId: string | null): MenuEditToken => ({
    systemStamp: null,
    savedOn: "2026-12-04T10:00:00.000Z",
    latestRevisionId: `${menuId}#0002`,
    publishedRevisionId
});

const createDetails = (options: ISetupOptions): MenuDetails => {
    const copy = options.copy ?? false;
    const menuId = copy ? "main-de" : "main";
    const published = options.published ?? copy;
    const publishedRevisionId = published ? PUBLISHED_DE : null;
    return {
        menu: {
            id: `${menuId}#0002`,
            menuId,
            version: 2,
            status: published ? "published" : "draft",
            locked: false,
            title: "Main menu",
            language: copy ? "de-DE" : "en-US",
            tree: options.tree ?? createTree(),
            settings: {},
            savedOn: "2026-12-04T10:00:00.000Z",
            savedBy: null
        },
        group: {
            groupId: "main",
            rootMenuId: "main",
            slug: "main",
            duplicating: options.duplicating ?? false,
            slugLocked: false
        },
        record: {
            menuId,
            groupId: "main",
            source: copy ? "main" : null,
            syncMode: copy ? (options.syncMode ?? "publish") : null
        },
        publishedRevisionId,
        token: createToken(menuId, publishedRevisionId)
    };
};

const copyItem = (menuId: string, language: string, syncMode: string): MenuCopyItem => ({
    menuId,
    title: "Main menu",
    language,
    status: "published",
    syncMode,
    sourceHasChanges: false,
    syncPending: false,
    syncRecommended: false,
    publishPending: false,
    flags: { nodes: 1, translated: 1, needsTranslation: 0, missingTranslation: 0 },
    syncError: null
});

const createCopies = (syncMode: string, extra: MenuCopyItem[] = []): MenuCopiesData => ({
    rootMenuId: "main",
    root: { menuId: "main", title: "Main menu", language: "en-US", status: "published" },
    copies: [copyItem("main-de", "de-DE", syncMode), ...extra]
});

const unpublishResult = (): MenuWriteResult => ({
    menu: { ...createDetails({ copy: true }).menu, status: "unpublished" },
    token: createToken("main-de", null),
    warnings: [],
    syncModeChanged: "draft"
});

describe("MenuEditorPresenter language copies", () => {
    let presenter: Abstraction.Interface;
    let getMenu: Mock;
    let getMenuCopies: Mock;
    let changeMenuSyncMode: Mock;
    let createMenuCopy: Mock;
    let previewMenuCopy: Mock;
    let getMenuSourceChanges: Mock;
    let unpublishMenu: Mock;
    let updateMenu: Mock<(input: UpdateMenuInput) => Promise<unknown>>;
    let restoreMenuNodes: Mock;
    let listLanguages: Mock;
    let deleteMenu: Mock;
    let notifier: INotifierMocks;
    let copies: MenuCopiesData;
    let buildMessages: MenuBuildMessagesAbstraction.Interface;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        const details = createDetails(options);
        copies = createCopies(options.syncMode ?? "publish");
        if (options.copyStatus) {
            copies.copies[0].status = options.copyStatus;
        }
        if (options.flags) {
            copies.copies[0].flags = options.flags;
        }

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
        getMenuCopies = vi.fn(async () => Result.ok(copies));
        container.registerInstance(GetMenuCopiesUseCase, {
            execute: getMenuCopies
        } as unknown as GetMenuCopiesUseCase.Interface);
        const rootInBuild = options.rootInBuild ?? true;
        const getMenuBuildStatus = vi.fn(async () => Result.ok(createBuild(rootInBuild)));
        getMenuBuildStatus.mockResolvedValueOnce(
            Result.ok(createBuild(rootInBuild, options.building ?? false))
        );
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: getMenuBuildStatus
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
        listLanguages = vi.fn(async () => Result.ok(LANGUAGES));
        container.registerInstance(ListLanguagesUseCase, {
            execute: listLanguages
        } as unknown as ListLanguagesUseCase.Interface);
        updateMenu = vi.fn();
        container.registerInstance(UpdateMenuUseCase, {
            execute: updateMenu
        } as unknown as UpdateMenuUseCase.Interface);
        container.registerInstance(PublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as PublishMenuUseCase.Interface);
        unpublishMenu = vi.fn(async () => Result.ok(unpublishResult()));
        container.registerInstance(UnpublishMenuUseCase, {
            execute: unpublishMenu
        } as unknown as UnpublishMenuUseCase.Interface);
        container.registerInstance(DeleteMenuRevisionUseCase, {
            execute: vi.fn()
        } as unknown as DeleteMenuRevisionUseCase.Interface);
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as ListMenuRevisionsUseCase.Interface);
        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
            canEdit: vi.fn(() => options.canEdit ?? true),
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
        container.registerInstance(PreviewListNodesUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as PreviewListNodesUseCase.Interface);
        container.registerInstance(LoadMenuSettingsUseCase, {
            execute: vi.fn(async () => Result.ok({ levels: [], fields: [] }))
        } as unknown as LoadMenuSettingsUseCase.Interface);

        changeMenuSyncMode = vi.fn(async (menuId: string, syncMode: SyncMode) => {
            const record: MenuRecordData = { menuId, groupId: "main", source: "main", syncMode };
            return Result.ok(record);
        });
        container.registerInstance(ChangeMenuSyncModeUseCase, {
            execute: changeMenuSyncMode
        } as unknown as ChangeMenuSyncModeUseCase.Interface);
        createMenuCopy = vi.fn(async (input: CreateMenuCopyInput) => {
            copies = createCopies(options.syncMode ?? "publish", [
                copyItem("main-fr", input.language, input.syncMode)
            ]);
            return Result.ok({ menu: { menuId: "main-fr" }, token: {}, warnings: [] });
        });
        container.registerInstance(CreateMenuCopyUseCase, {
            execute: createMenuCopy
        } as unknown as CreateMenuCopyUseCase.Interface);
        previewMenuCopy = vi.fn(async () =>
            Result.ok({
                nodes: 1,
                mapped: 1,
                missingTranslation: 0,
                needsTranslation: 0,
                languageTaken: false
            })
        );
        container.registerInstance(PreviewMenuCopyUseCase, {
            execute: previewMenuCopy
        } as unknown as PreviewMenuCopyUseCase.Interface);
        container.registerInstance(SyncMenuCopyUseCase, {
            execute: vi.fn(async () => Result.ok(undefined))
        } as unknown as SyncMenuCopyUseCase.Interface);
        getMenuSourceChanges = vi.fn(async () => Result.ok([]));
        container.registerInstance(GetMenuSourceChangesUseCase, {
            execute: getMenuSourceChanges
        } as unknown as GetMenuSourceChangesUseCase.Interface);
        restoreMenuNodes = vi.fn();
        container.registerInstance(RestoreMenuNodesUseCase, {
            execute: restoreMenuNodes
        } as unknown as RestoreMenuNodesUseCase.Interface);

        container.register(MenuBuildMessages).inSingletonScope();
        container.register(BuildStatusPresenter);
        container.register(RevisionsPresenter);
        container.register(GeneratedRowsPresenter);
        container.registerInstance(FormModelFactory, createTestFormModelFactory());
        container.register(NodeFormPresenter);
        container.register(ListPreviewPresenter);
        container.register(MenuSettingsPresenter);
        container.register(LanguageCopiesPresenter);
        registerIdentifierFakes(container);
        container.registerInstance(CheckMenuSlugUseCase, {
            execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
        } as unknown as CheckMenuSlugUseCase.Interface);
        // A detach takes the copy out of the group: the next copies read no longer lists it.
        container.registerInstance(DetachMenuCopyUseCase, {
            execute: vi.fn(async (menuId: string) => {
                const rest = copies.copies.filter(copy => copy.menuId !== menuId);
                copies = { ...copies, copies: rest };
                return Result.ok({});
            })
        } as unknown as DetachMenuCopyUseCase.Interface);
        container.register(DetachCopyPresenter);
        deleteMenu = vi.fn(async () => Result.ok(undefined));
        container.registerInstance(DeleteMenuUseCase, {
            execute: deleteMenu
        } as unknown as DeleteMenuUseCase.Interface);
        container.register(DeleteMenuPresenter);
        container.register(DuplicateMenuPresenter);
        container.register(CopyEditorPresenter);
        PendingRevisionIssuesFeature.register(container);
        container.register(MenuEditorPresenter);
        presenter = container.resolve(Abstraction);
        buildMessages = container.resolve(MenuBuildMessagesAbstraction);
        notifier = {
            success: vi.fn(),
            error: vi.fn(),
            info: vi.fn(),
            errorWithAction: vi.fn(),
            infoWithAction: vi.fn(),
            copyText: vi.fn(async () => undefined)
        };
        presenter.setNotifier(notifier);
        presenter.setNodeTypeConfigs(CONFIGS);
        await presenter.load({ menuId: details.menu.menuId, revision: null });
    };

    /** Opens the drawer and waits for its read. */
    const openDrawer = async (): Promise<void> => {
        presenter.openLanguageCopies();
        await vi.waitFor(() => expect(presenter.languageCopies.vm.root).not.toBeNull());
    };

    const germanLine = (): CopyLineVm => {
        const line = presenter.languageCopies.vm.copies.find(item => item.menuId === "main-de");
        if (!line) {
            throw new Error("No German copy line.");
        }
        return line;
    };

    const blockedModes = (): string[] => germanLine().blockedSyncModes;

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("runs no copies, preview or language reads beyond the load on editor open", async () => {
        await setup({ copy: true });

        expect(presenter.languageCopies.vm.open).toBe(false);
        expect(getMenuCopies).toHaveBeenCalledTimes(1);
        expect(previewMenuCopy).not.toHaveBeenCalled();
        expect(getMenuSourceChanges).not.toHaveBeenCalled();
        expect(changeMenuSyncMode).not.toHaveBeenCalled();
        expect(listLanguages).toHaveBeenCalledTimes(1);
    });

    it("opens the blocked delete dialog of an original from its copies; a deleted copy leaves them", async () => {
        await setup();
        const onMenuDeleted = vi.fn();

        presenter.openDelete(onMenuDeleted);
        const dialog = presenter.delete.vm.dialog;
        if (dialog?.kind !== "blocked") {
            throw new Error("No blocked dialog.");
        }
        expect(dialog.copies).toHaveLength(1);
        expect(dialog.copies[0]).toMatchObject({
            menuId: "main-de",
            slug: "main",
            languageLabel: "Deutsch",
            canDelete: true,
            canDetach: true
        });

        presenter.delete.requestCopyDelete("main-de");
        await presenter.delete.confirmDelete();

        expect(deleteMenu).toHaveBeenCalledWith("main-de");
        expect(onMenuDeleted).not.toHaveBeenCalled();
        expect(notifier.success).toHaveBeenCalledWith("Main menu (Deutsch) deleted.");
        expect(presenter.vm.languageOptions.map(option => option.menuId)).toEqual(["main"]);

        presenter.delete.requestRootDelete();
        await presenter.delete.confirmDelete();

        expect(deleteMenu).toHaveBeenCalledWith("main");
        expect(notifier.success).toHaveBeenLastCalledWith("Main menu deleted.");
        expect(onMenuDeleted).toHaveBeenCalledTimes(1);
    });

    it("confirms the delete of the open copy with its language and calls back", async () => {
        await setup({ copy: true });
        const onMenuDeleted = vi.fn();

        presenter.openDelete(onMenuDeleted);
        expect(presenter.delete.vm.dialog).toMatchObject({
            kind: "confirm",
            menuId: "main-de",
            slug: "main",
            languageLabel: "Deutsch"
        });
        await presenter.delete.confirmDelete();

        expect(notifier.success).toHaveBeenCalledWith("Main menu (Deutsch) deleted.");
        expect(onMenuDeleted).toHaveBeenCalledTimes(1);
        // The toast comes first: the navigation after it unmounts the view.
        const toastOrder = notifier.success.mock.invocationCallOrder[0];
        const deletedOrder = onMenuDeleted.mock.invocationCallOrder[0];
        expect(toastOrder).toBeLessThan(deletedOrder);
    });

    it("opens no delete or duplicate while the menu has unsaved changes", async () => {
        await setup();
        presenter.updateNode("a", { title: "A2" });

        presenter.openDelete(vi.fn());
        presenter.openDuplicate();

        expect(presenter.vm.deleteMenuDisabledReason).toBe("Save or discard your changes first.");
        expect(presenter.vm.duplicateDisabledReason).toBe("Save or discard your changes first.");
        expect(presenter.delete.vm.dialog).toBeNull();
        expect(presenter.duplicate.vm.open).toBe(false);
    });

    it("drops a copy detached from the blocked delete dialog", async () => {
        await setup();
        presenter.openDelete(vi.fn());

        presenter.openDetach("main-de");
        expect(presenter.detach.vm.open).toBe(true);
        presenter.detach.setIdentifier("main-de");
        await vi.waitFor(() => expect(presenter.detach.vm.canSubmit).toBe(true));
        await presenter.detach.submit();

        await vi.waitFor(() =>
            expect(presenter.delete.vm.dialog).toMatchObject({ kind: "blocked", copies: [] })
        );
        expect(presenter.vm.languageOptions.map(option => option.menuId)).toEqual(["main"]);
        expect(notifier.success).toHaveBeenCalledWith("Main menu (Deutsch) is now its own menu.");
    });

    it("opens no Detach from the blocked delete dialog for a copy whose line can't detach", async () => {
        await setup({ canEdit: false });
        presenter.openDelete(vi.fn());
        const dialog = presenter.delete.vm.dialog;
        if (dialog?.kind !== "blocked") {
            throw new Error("No blocked dialog.");
        }
        expect(dialog.copies[0].canDetach).toBe(false);

        presenter.openDetach("main-de");

        expect(presenter.detach.vm.open).toBe(false);
    });

    it("opens the drawer for the open menu", async () => {
        await setup({ copy: true });

        await openDrawer();

        expect(presenter.languageCopies.vm.open).toBe(true);
        expect(getMenuCopies).toHaveBeenCalledTimes(2);
        expect(getMenuCopies).toHaveBeenLastCalledWith("main-de");
    });

    it("does not open the drawer while the group is being duplicated", async () => {
        await setup({ duplicating: true });
        const reads = getMenuCopies.mock.calls.length;

        presenter.openLanguageCopies();

        expect(presenter.languageCopies.vm.open).toBe(false);
        expect(getMenuCopies).toHaveBeenCalledTimes(reads);
    });

    it("offers Change mode on the Sync mode is now Draft toast, which opens the drawer", async () => {
        await setup({ copy: true, syncMode: "publish" });

        await presenter.unpublish();
        await presenter.confirmRevisionWrite();

        expect(notifier.info).not.toHaveBeenCalled();
        expect(notifier.infoWithAction).toHaveBeenCalledTimes(1);
        const [title, message, action] = notifier.infoWithAction.mock.calls[0];
        expect(title).toBe("Sync mode is now Draft");
        expect(message).toBe("Unpublishing stopped automatic publishing for Deutsch.");
        expect(action.text).toBe("Change mode");
        expect(presenter.languageCopies.vm.open).toBe(false);

        action.onClick();
        await vi.waitFor(() => expect(presenter.languageCopies.vm.root).not.toBeNull());

        expect(presenter.languageCopies.vm.open).toBe(true);
        expect(getMenuCopies).toHaveBeenLastCalledWith("main-de");
    });

    it("lists a copy created in the drawer in the language switcher without a getMenu", async () => {
        await setup();
        const getMenuCalls = getMenu.mock.calls.length;
        await openDrawer();

        presenter.languageCopies.openCreate();
        presenter.languageCopies.setCreateLanguage("fr-FR");
        await presenter.languageCopies.createCopy();

        expect(presenter.vm.languageOptions.map(option => option.label)).toEqual([
            "English (US) (en-US) · original",
            "Deutsch (de-DE) · copy",
            "Français (fr-FR) · copy"
        ]);
        expect(getMenu).toHaveBeenCalledTimes(getMenuCalls);
    });

    it("drops a copy detached in the drawer from the language switcher without a getMenu", async () => {
        await setup();
        const getMenuCalls = getMenu.mock.calls.length;
        await openDrawer();

        presenter.languageCopies.openDetach("main-de");
        presenter.languageCopies.detach.setIdentifier("main-de");
        await vi.waitFor(() => expect(presenter.languageCopies.detach.vm.canSubmit).toBe(true));
        await presenter.languageCopies.detach.submit();

        await vi.waitFor(() =>
            expect(presenter.vm.languageOptions.map(option => option.label)).toEqual([
                "English (US) (en-US) · original"
            ])
        );
        expect(getMenuCopies).toHaveBeenCalledTimes(3);
        expect(getMenu).toHaveBeenCalledTimes(getMenuCalls);
        expect(presenter.vm.isCopy).toBe(false);
    });

    it("labels the original in a copy's editor with the language from the load's copies data", async () => {
        await setup({ copy: true, rootInBuild: false });

        expect(presenter.vm.languageOptions[0].label).toBe("English (US) (en-US) · original");
        expect(presenter.vm.sourceLanguageLabel).toBe("English (US)");
        expect(getMenuCopies).toHaveBeenCalledTimes(1);
    });

    it("names no sync mode switch on unpublish after a change to draft in the drawer", async () => {
        await setup({ copy: true, syncMode: "publish" });
        await openDrawer();

        await presenter.languageCopies.setSyncMode("main-de", "draft");

        expect(presenter.vm.syncMode).toBe("draft");
        await presenter.unpublish();
        expect(presenter.vm.dialog).toMatchObject({
            kind: "revisionWrite",
            body: "The menu is removed from the website."
        });
        await presenter.confirmRevisionWrite();
        expect(presenter.vm.dialog).toBeNull();
        expect(unpublishMenu).toHaveBeenCalledTimes(1);
    });

    it("names the sync mode switch again after a change back to publish", async () => {
        await setup({ copy: true, syncMode: "publish" });
        await openDrawer();

        await presenter.languageCopies.setSyncMode("main-de", "draft");
        await presenter.languageCopies.setSyncMode("main-de", "publish");

        expect(presenter.vm.syncMode).toBe("publish");
        await presenter.unpublish();
        expect(presenter.vm.dialog).toMatchObject({
            kind: "revisionWrite",
            body: "The menu is removed from the website. Its sync mode switches to Draft."
        });
        expect(unpublishMenu).not.toHaveBeenCalled();
    });

    it("disables Sync now and the publishing modes on its own copy while dirty", async () => {
        await setup({ copy: true, syncMode: "draft" });
        await openDrawer();

        expect(germanLine().syncNowDisabledReason).toBeNull();
        expect(blockedModes()).toEqual([]);

        runInAction(() => {
            presenter.updateNode("a", { title: "Start" });
        });

        expect(presenter.vm.dirty).toBe(true);
        expect(germanLine().syncNowDisabledReason).toBe("Save or discard your changes first.");
        expect(blockedModes()).toEqual(["publish", "publishWhenTranslated"]);
    });

    it("does not treat another copy as dirty", async () => {
        await setup({ syncMode: "draft" });
        await openDrawer();

        runInAction(() => {
            presenter.updateNode("a", { title: "Start" });
        });

        expect(presenter.vm.dirty).toBe(true);
        expect(germanLine().syncNowDisabledReason).toBeNull();
    });

    it("disables Sync now and the publishing modes while only the draft title is changed", async () => {
        await setup({ copy: true, syncMode: "draft" });
        await openDrawer();

        runInAction(() => {
            presenter.setTitle("Hauptmenü neu");
        });

        expect(presenter.vm.dirty).toBe(true);
        expect(germanLine().syncNowDisabledReason).toBe("Save or discard your changes first.");
        expect(blockedModes()).toEqual(["publish", "publishWhenTranslated"]);
    });

    it("disables the drawer's writes on every copy while the editor saves", async () => {
        await setup({ syncMode: "draft" });
        await openDrawer();
        let finishSave = (_result: unknown): void => {};
        updateMenu.mockImplementationOnce(
            () =>
                new Promise(resolve => {
                    finishSave = resolve;
                })
        );
        runInAction(() => {
            presenter.setTitle("Main 2");
        });
        const saving = presenter.save();

        expect(presenter.vm.saving).toBe(true);
        expect(germanLine().syncNowDisabledReason).toBe("Wait for the save to finish.");
        expect(germanLine().syncModeDisabled).toBe(true);
        expect(germanLine().canDetach).toBe(false);
        expect(presenter.languageCopies.vm.createDisabledReason).toBe(
            "Wait for the save to finish."
        );

        finishSave(Result.fail(new DomainError({ message: "Down." })));
        await saving;

        expect(germanLine().syncNowDisabledReason).toBeNull();
    });

    it("disposes the drawer presenter with the editor", async () => {
        await setup({ copy: true });
        await openDrawer();

        const options = presenter.vm.languageOptions;
        const reads = getMenuCopies.mock.calls.length;

        presenter.dispose();
        buildMessages.received("main");
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(presenter.languageCopies.vm.open).toBe(false);
        expect(getMenuCopies).toHaveBeenCalledTimes(reads);
        expect(presenter.vm.languageOptions).toEqual(options);
    });

    describe("copy editor", () => {
        const PUBLISHED_READ = ["main", "published"];

        /** The `getMenu` calls that read the original's published revision. */
        const originalReads = (): unknown[][] =>
            getMenu.mock.calls.filter(call => call[0] === "main" && call[1] === "published");

        const flush = async (): Promise<void> => {
            await new Promise(resolve => setTimeout(resolve, 0));
        };

        const savedResult = (tree: EditorNode[]): MenuWriteResult => ({
            menu: { ...createDetails({ copy: true }).menu, tree },
            token: { ...createToken("main-de", PUBLISHED_DE), savedOn: "2026-12-05T10:00:00.000Z" },
            warnings: [],
            syncModeChanged: null
        });

        it("reads the original's published revision once on a copy load", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            await flush();

            expect(originalReads()).toEqual([PUBLISHED_READ]);
            expect(presenter.copyEditor.vm.active).toBe(true);
        });

        it("does not read the original on an original's load", async () => {
            await setup({ tree: createReviewTree() });
            await flush();

            expect(originalReads()).toEqual([]);
            expect(presenter.copyEditor.vm.active).toBe(false);
        });

        it("shows under the Flagged filter and a search only nodes that match both", async () => {
            await setup({ copy: true, tree: createReviewTree() });

            presenter.setSearch("kontakt");
            expect(presenter.vm.filterIds).toEqual(["p1", "c1", "p2", "c3", "n4"]);
            presenter.copyEditor.setFilter("flagged");

            expect(presenter.vm.filterIds).toEqual(["n4"]);
            expect(presenter.vm.moveDisabledReason).toBe("Clear the search to move nodes.");
        });

        it("disables moves under a filter without a search", async () => {
            await setup({ copy: true, tree: createReviewTree() });

            presenter.copyEditor.setFilter("flagged");

            expect(presenter.vm.filterIds).toEqual(["p1", "c2", "p2", "n4"]);
            expect(presenter.vm.moveDisabledReason).toBe("Show all nodes to move them.");
        });

        it("reads the editor's vm under an active filter without a computed cycle", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            presenter.copyEditor.setFilter("flagged");
            let error: unknown = null;

            const stop = autorun(() => {
                try {
                    void presenter.vm.filterIds;
                    void presenter.copyEditor.vm.flaggedPosition;
                } catch (caught) {
                    error = caught;
                }
            });
            stop();

            expect(error).toBeNull();
        });

        it("opens the collapsed parent of a flagged node when the filter turns on", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            expect(presenter.vm.expandedIds).toEqual([]);

            presenter.copyEditor.setFilter("flagged");

            expect(presenter.vm.expandedIds).toEqual(["p1"]);
        });

        it("resets the filter and the selection on a load", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            presenter.copyEditor.setFilter("flagged");
            presenter.copyEditor.toggleSelected("c2");
            expect(presenter.copyEditor.vm.selectedIds).toEqual(["c2"]);

            await presenter.reload();

            expect(presenter.copyEditor.vm.filter).toBe("all");
            expect(presenter.copyEditor.vm.selectedIds).toEqual([]);
        });

        it("drops a copies answer that arrives after dispose", async () => {
            await setup({ copy: true, tree: createReviewTree(), building: true });
            const answer = deferred<Result<MenuCopiesData>>();
            getMenuCopies.mockImplementationOnce(() => answer.promise);
            const reads = getMenuCopies.mock.calls.length;

            buildMessages.received("main");
            await vi.waitFor(() => expect(getMenuCopies).toHaveBeenCalledTimes(reads + 1));
            presenter.dispose();
            answer.resolve(Result.ok(createCopies("draft")));
            await flush();

            expect(presenter.vm.syncMode).toBe("publish");
            expect(presenter.copyEditor.vm.syncMode?.value).toBe("publish");
        });

        it("follows an unpublish that switched the copy to draft", async () => {
            await setup({ copy: true, syncMode: "publish" });

            await presenter.unpublish();
            await presenter.confirmRevisionWrite();

            expect(presenter.copyEditor.vm.syncMode?.value).toBe("draft");
        });

        it("reads the copies once when the build of an active copy editor ends", async () => {
            await setup({ copy: true, tree: createReviewTree(), building: true });
            const reads = getMenuCopies.mock.calls.length;

            buildMessages.received("main");
            await vi.waitFor(() => expect(getMenuCopies).toHaveBeenCalledTimes(reads + 1));
            await flush();

            expect(getMenuCopies).toHaveBeenCalledTimes(reads + 1);
            expect(getMenuCopies).toHaveBeenLastCalledWith("main-de");
        });

        it("reads no copies when the build of an original ends", async () => {
            await setup({ tree: createReviewTree(), building: true });
            const reads = getMenuCopies.mock.calls.length;

            buildMessages.received("main");
            await vi.waitFor(() => expect(presenter.vm.building).toBe(false));
            await flush();

            expect(getMenuCopies).toHaveBeenCalledTimes(reads);
            expect(originalReads()).toEqual([]);
        });

        it("reads the original again after an adopted quiet reload", async () => {
            await setup({ copy: true, tree: createReviewTree(), building: true });
            await flush();
            expect(originalReads()).toHaveLength(1);

            buildMessages.received("main");
            await vi.waitFor(() => expect(originalReads()).toHaveLength(2));
            await flush();

            expect(originalReads()).toHaveLength(2);
        });

        it("marks two nodes in one tree change and saves the flag of the marked nodes only", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            let changes = 0;
            const stop = reaction(
                () => presenter.vm.tree,
                () => {
                    changes += 1;
                }
            );

            // One `patchNodes` host call for both nodes.
            presenter.copyEditor.markTranslated(["c2", "p2"]);
            stop();

            expect(changes).toBe(1);
            expect(presenter.vm.dirty).toBe(true);

            const serverTree = createReviewTree().map(node => {
                const { needsTranslation: _flag, ...rest } = node;
                return rest;
            });
            updateMenu.mockResolvedValueOnce(Result.ok(savedResult(serverTree)));
            await presenter.save();

            const input = updateMenu.mock.calls[0][0];
            const [p1, p2, n4] = input.tree;
            expect(p1.needsTranslation).toBeUndefined();
            expect(p1.children[0].needsTranslation).toBeUndefined();
            expect(p1.children[1].needsTranslation).toBe(false);
            expect(p2.needsTranslation).toBe(false);
            expect(n4.needsTranslation).toBe(true);
            expect(presenter.vm.dirty).toBe(false);
        });

        it("counts a node a refused save found unfinished as fix errors, and walks to it", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            presenter.keepForm("c1", { unfinished: ["where"], state: [] });

            await presenter.save();

            expect(updateMenu).not.toHaveBeenCalled();
            expect(presenter.vm.selectedId).toBe("c1");
            const fixErrors = presenter.copyEditor.vm.flagCounts.find(
                count => count.text === "Fix errors"
            );
            expect(fixErrors?.count).toBe(1);
            expect(
                presenter.copyEditor.vm.flagCounts.some(count => count.text === "Incomplete")
            ).toBe(false);
            presenter.select("p1");
            presenter.copyEditor.selectFlagged("next");
            expect(presenter.vm.selectedId).toBe("c1");
        });

        it("lists a mark in the stale dialog of a Save", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            updateMenu.mockResolvedValueOnce(Result.fail(staleError()));

            presenter.copyEditor.markTranslated(["c2"]);
            await presenter.save();

            const dialog = presenter.vm.dialog;
            expect(dialog?.kind).toBe("stale");
            const edits = dialog?.kind === "stale" ? dialog.edits : [];
            expect(edits).toEqual([
                { nodeId: "c2", title: "Preise", description: "Marked as translated" }
            ]);
        });

        it("refuses edits and Save while a restore request runs", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            let finish: (value: unknown) => void = () => undefined;
            restoreMenuNodes.mockImplementationOnce(
                () =>
                    new Promise(resolve => {
                        finish = resolve;
                    })
            );

            const pending = presenter.copyEditor.restore(["t1"]);
            presenter.updateNode("c1", { title: "Kontakt neu" });
            const saved = await presenter.save();

            expect(presenter.vm.dirty).toBe(false);
            expect(saved).toBe(false);
            expect(updateMenu).not.toHaveBeenCalled();

            finish(Result.ok(savedResult(createReviewTree())));
            await pending;
            presenter.updateNode("c1", { title: "Kontakt neu" });
            expect(presenter.vm.dirty).toBe(true);
        });

        it("keeps the tree and takes the new token after a restore, so the next Save succeeds", async () => {
            await setup({ copy: true, tree: createReviewTree() });
            const tree = presenter.vm.tree;
            const restored = savedResult(createReviewTree());
            restoreMenuNodes.mockResolvedValueOnce(Result.ok(restored));

            await presenter.copyEditor.restore(["t1"]);

            expect(presenter.vm.tree).toBe(tree);
            expect(presenter.vm.dirty).toBe(false);
            expect(notifier.error).not.toHaveBeenCalled();

            presenter.updateNode("c1", { title: "Kontakt neu" });
            const saved = savedResult(createReviewTree());
            updateMenu.mockResolvedValueOnce(Result.ok(saved));
            const result = await presenter.save();

            const input = updateMenu.mock.calls[0][0];
            expect(input.token).toEqual(restored.token);
            expect(result).toBe(true);
        });
    });

    describe("not built reasons", () => {
        it("names the draft-mode reason on the own menu and the original's line", async () => {
            await setup({ copy: true, published: false, syncMode: "draft" });

            const vm = presenter.build.vm;
            expect(vm.notBuiltReason).toBe(
                "Only published menus are built. Publish this copy, or switch it to a publishing sync mode."
            );
            expect(vm.languages.map(line => line.reason)).toEqual([
                "Waiting for the first build. Rebuild if this stays.",
                vm.notBuiltReason
            ]);
        });

        it("counts the saved revision's flagged nodes, not the working tree", async () => {
            await setup({
                copy: true,
                published: false,
                syncMode: "publishWhenTranslated",
                tree: createReviewTree(),
                flags: { nodes: 9, translated: 6, needsTranslation: 2, missingTranslation: 1 }
            });
            const text =
                "Only published menus are built. This copy publishes by itself once every node is translated (3 left).";
            expect(presenter.build.vm.notBuiltReason).toBe(text);

            presenter.copyEditor.markTranslated(["c2"]);

            expect(presenter.vm.dirty).toBe(true);
            expect(presenter.build.vm.notBuiltReason).toBe(text);
        });

        it("takes the own status from the latest revision in a revision view", async () => {
            await setup({
                copy: true,
                published: false,
                syncMode: "draft",
                copyStatus: "unpublished"
            });
            expect(presenter.build.vm.notBuiltReason).toContain("Publish this copy");

            await presenter.load({ menuId: "main-de", revision: "main-de#0001" });

            expect(presenter.vm.viewingRevision).not.toBeNull();
            expect(presenter.build.vm.notBuiltReason).toBe(
                "This menu is unpublished, so the website no longer gets it."
            );
        });

        it("knows no member that is not in the group", async () => {
            await setup({ copy: true });

            expect(presenter.notBuiltMembers.member("unknown")).toBeNull();
        });

        it("reads the editor view model with an open build status without a computed cycle", async () => {
            await setup({ copy: true, published: false, syncMode: "draft" });
            presenter.build.openDetails();
            const seen: boolean[] = [];

            const dispose = autorun(() => {
                seen.push(presenter.vm.building);
                seen.push(presenter.build.vm.detailsOpen);
            });

            expect(seen).toEqual([false, true]);
            expect(() => presenter.vm).not.toThrow();
            dispose();
        });
    });
});
