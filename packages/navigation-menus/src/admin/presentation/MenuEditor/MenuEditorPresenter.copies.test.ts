import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { runInAction } from "mobx";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuCopyItem } from "~/admin/domain/MenuCopyItem.js";
import type {
    MenuDetails,
    MenuEditToken,
    MenuRecordData,
    MenuWriteResult
} from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import { ChangeMenuSyncModeUseCase } from "~/admin/features/ChangeMenuSyncMode/abstractions.js";
import { CreateMenuCopyUseCase } from "~/admin/features/CreateMenuCopy/abstractions.js";
import type { CreateMenuCopyInput } from "~/admin/features/CreateMenuCopy/abstractions.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { GetMenuSourceChangesUseCase } from "~/admin/features/GetMenuSourceChanges/abstractions.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions.js";
import { PreviewMenuCopyUseCase } from "~/admin/features/PreviewMenuCopy/abstractions.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions.js";
import { SyncMenuCopyUseCase } from "~/admin/features/SyncMenuCopy/abstractions.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "../LanguageCopies/LanguageCopiesPresenter.js";
import type { CopyLineVm } from "../LanguageCopies/abstractions.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import type { EditorNotifierAction } from "./EditorNotifier.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";

interface ISetupOptions {
    /** Opens the German copy instead of the original. */
    copy?: boolean;
    syncMode?: SyncMode;
    /** The build status lists the original; false leaves only the copy's entry. */
    rootInBuild?: boolean;
    /** The group is being duplicated. */
    duplicating?: boolean;
}

interface INotifierMocks extends EditorNotifier {
    success: Mock;
    error: Mock;
    info: Mock;
    infoWithAction: Mock;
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

const createBuild = (rootInBuild: boolean): MenuBuildStatus => {
    const copy = { menuId: "main-de", language: "de-DE", builtAt: null, error: null };
    const root = { menuId: "main", language: "en-US", builtAt: null, error: null };
    return {
        building: false,
        outdated: false,
        slugConflict: false,
        languages: rootInBuild ? [root, copy] : [copy],
        nodeIssues: {}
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
    const publishedRevisionId = copy ? PUBLISHED_DE : null;
    return {
        menu: {
            id: `${menuId}#0002`,
            menuId,
            version: 2,
            status: copy ? "published" : "draft",
            locked: false,
            title: "Main menu",
            language: copy ? "de-DE" : "en-US",
            tree: createTree(),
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
    let listLanguages: Mock;
    let notifier: INotifierMocks;
    let copies: MenuCopiesData;
    let buildMessages: MenuBuildMessagesAbstraction.Interface;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        const details = createDetails(options);
        copies = createCopies(options.syncMode ?? "publish");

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
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: vi.fn(async () => Result.ok(createBuild(options.rootInBuild ?? true)))
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
        listLanguages = vi.fn(async () => Result.ok(LANGUAGES));
        container.registerInstance(ListLanguagesUseCase, {
            execute: listLanguages
        } as unknown as ListLanguagesUseCase.Interface);
        container.registerInstance(UpdateMenuUseCase, {
            execute: vi.fn()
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
        container.register(DuplicateMenuPresenter);
        container.register(MenuEditorPresenter);
        presenter = container.resolve(Abstraction);
        buildMessages = container.resolve(MenuBuildMessagesAbstraction);
        notifier = {
            success: vi.fn(),
            error: vi.fn(),
            info: vi.fn(),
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

    const publishingOptionsDisabled = (): boolean[] =>
        germanLine()
            .syncModeOptions.filter(option => option.value.startsWith("publish"))
            .map(option => option.disabled);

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
        await presenter.confirmModeSwitch();

        expect(notifier.info).not.toHaveBeenCalled();
        expect(notifier.infoWithAction).toHaveBeenCalledTimes(1);
        const [title, message, action] = notifier.infoWithAction.mock.calls[0] as [
            string,
            string,
            EditorNotifierAction
        ];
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
            "English (US) · original",
            "Deutsch · copy",
            "Français · copy"
        ]);
        expect(getMenu).toHaveBeenCalledTimes(getMenuCalls);
    });

    it("labels the original in a copy's editor with the language from the load's copies data", async () => {
        await setup({ copy: true, rootInBuild: false });

        expect(presenter.vm.languageOptions[0].label).toBe("English (US) · original");
        expect(presenter.vm.sourceLanguageLabel).toBe("English (US)");
        expect(getMenuCopies).toHaveBeenCalledTimes(1);
    });

    it("unpublishes without the mode switch dialog after a change to draft in the drawer", async () => {
        await setup({ copy: true, syncMode: "publish" });
        await openDrawer();

        await presenter.languageCopies.setSyncMode("main-de", "draft");

        expect(presenter.vm.syncMode).toBe("draft");
        await presenter.unpublish();
        expect(presenter.vm.dialog).toBeNull();
        expect(unpublishMenu).toHaveBeenCalledTimes(1);
    });

    it("asks through the mode switch dialog again after a change back to publish", async () => {
        await setup({ copy: true, syncMode: "publish" });
        await openDrawer();

        await presenter.languageCopies.setSyncMode("main-de", "draft");
        await presenter.languageCopies.setSyncMode("main-de", "publish");

        expect(presenter.vm.syncMode).toBe("publish");
        await presenter.unpublish();
        expect(presenter.vm.dialog?.kind).toBe("modeSwitch");
        expect(unpublishMenu).not.toHaveBeenCalled();
    });

    it("disables Sync now and the publishing modes on its own copy while dirty", async () => {
        await setup({ copy: true, syncMode: "draft" });
        await openDrawer();

        expect(germanLine().syncNowDisabledReason).toBeNull();
        expect(publishingOptionsDisabled()).toEqual([false, false]);

        runInAction(() => {
            presenter.updateNode("a", { title: "Start" });
        });

        expect(presenter.vm.dirty).toBe(true);
        expect(germanLine().syncNowDisabledReason).toBe("Save or discard your changes first.");
        expect(publishingOptionsDisabled()).toEqual([true, true]);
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
        expect(publishingOptionsDisabled()).toEqual([true, true]);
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
});
