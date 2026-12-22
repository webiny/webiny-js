import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import type { EditorNotifierAction } from "./EditorNotifier.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { MenuBuildMessages as MenuBuildMessagesAbstraction } from "~/admin/features/MenuBuildMessages/abstractions.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import type { UpdateMenuInput } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import type { GatewayValidationIssue } from "./ValidationIssues.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

interface ISetupOptions {
    canEdit?: boolean;
    canReadSettings?: boolean;
    publishedRevisionId?: string | null;
    build?: MenuBuildStatus;
    /** Opens this older revision instead of the latest. */
    revision?: string;
}

interface IMenuOverrides {
    id?: string;
    version?: number;
    status?: string;
    title?: string;
    settings?: Record<string, unknown>;
}

interface INotifierMocks extends EditorNotifier {
    success: Mock;
    error: Mock;
    info: Mock;
    errorWithAction: Mock<(message: string, action: EditorNotifierAction) => void>;
    infoWithAction: Mock<(title: string, message: string, action: EditorNotifierAction) => void>;
    copyText: Mock;
}

const LOADED_SETTINGS: Record<string, unknown> = {
    baseUrl: "https://a.io",
    trailingSlash: true
};

const SETTINGS_FIELDS: SettingsFieldInfo[] = [
    { key: "baseUrl", label: "Base URL", group: "URLs", description: null }
];

const node = (id: string): EditorNode => ({
    id,
    type: "group",
    title: id.toUpperCase(),
    data: {},
    extensions: {},
    children: []
});

const createTree = (): EditorNode[] => [node("n1"), node("n2")];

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

const BUILT: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [
        { menuId: "main", language: "en-US", builtAt: "2026-12-05T10:00:00.000Z", error: null }
    ],
    nodeIssues: {},
    targetTitles: {}
};

const BUILDING: MenuBuildStatus = { ...BUILT, building: true };

const createToken = (overrides: Partial<MenuEditToken> = {}): MenuEditToken => ({
    systemStamp: null,
    savedOn: "2026-12-04T10:00:00.000Z",
    latestRevisionId: "main#0002",
    publishedRevisionId: null,
    ...overrides
});

const createMenu = (tree: EditorNode[], overrides: IMenuOverrides = {}): MenuRevisionData => ({
    id: overrides.id ?? "main#0002",
    menuId: "main",
    version: overrides.version ?? 2,
    status: overrides.status ?? "draft",
    locked: false,
    title: overrides.title ?? "Main menu",
    language: "en-US",
    tree,
    settings: overrides.settings ?? LOADED_SETTINGS,
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null
});

const createDetails = (options: ISetupOptions): MenuDetails => {
    const publishedRevisionId = options.publishedRevisionId ?? null;
    const revision = options.revision;
    const menu = revision
        ? createMenu(createTree(), { id: revision, version: 1 })
        : createMenu(createTree());
    return {
        menu,
        group: {
            groupId: "group-main",
            rootMenuId: "main",
            slug: "main",
            duplicating: false,
            slugLocked: false
        },
        record: { menuId: "main", groupId: "group-main", source: null, syncMode: null },
        publishedRevisionId,
        token: createToken({ publishedRevisionId })
    };
};

const warning = (key: string, level: SettingsWarning["level"] = "menu"): SettingsWarning => ({
    level,
    language: null,
    nodeId: level === "node" ? "n1" : null,
    key,
    code: "unsafe",
    message: `${key} looks wrong.`
});

const validationError = (issues: GatewayValidationIssue[]): DomainError =>
    new DomainError({
        code: "NavigationMenus/Menu/ValidationError",
        message: "Validation failed.",
        data: { issues }
    });

const ISSUES: GatewayValidationIssue[] = [
    { path: "title", code: "required", message: "The menu needs a title." },
    { path: "settings.baseUrl", code: "invalid", message: "Base URL is invalid." },
    { path: "settings.trailingSlash", code: "invalid", message: "Trailing slash is invalid." },
    {
        path: "nodes.n1.overrides.entryUrlTemplate",
        nodeId: "n1",
        code: "invalid",
        message: "Template is invalid."
    }
];

describe("MenuEditorPresenter menu draft", () => {
    let presenter: Abstraction.Interface;
    let getMenu: Mock;
    let updateMenu: Mock<(input: UpdateMenuInput) => Promise<unknown>>;
    let unpublishMenu: Mock;
    let canRead: Mock;
    let buildMessages: MenuBuildMessagesAbstraction.Interface;
    let notifier: INotifierMocks;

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
            execute: vi.fn(async () => Result.ok({ rootMenuId: "main", copies: [] }))
        } as unknown as GetMenuCopiesUseCase.Interface);
        const getBuildStatus = vi.fn(async () => Result.ok(BUILT));
        getBuildStatus.mockResolvedValueOnce(Result.ok(options.build ?? BUILT));
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: getBuildStatus
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));

        updateMenu = vi.fn();
        container.registerInstance(UpdateMenuUseCase, {
            execute: updateMenu
        } as unknown as UpdateMenuUseCase.Interface);
        container.registerInstance(PublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as PublishMenuUseCase.Interface);
        unpublishMenu = vi.fn();
        container.registerInstance(UnpublishMenuUseCase, {
            execute: unpublishMenu
        } as unknown as UnpublishMenuUseCase.Interface);

        const canEdit = options.canEdit ?? true;
        const canReadSettings = options.canReadSettings ?? true;
        canRead = vi.fn((entity: string) => entity !== "settings" || canReadSettings);
        container.registerInstance(NavigationMenuPermissions, {
            canRead,
            canEdit: vi.fn(() => canEdit),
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
        container.registerInstance(DeleteMenuRevisionUseCase, {
            execute: vi.fn()
        } as unknown as DeleteMenuRevisionUseCase.Interface);
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as ListMenuRevisionsUseCase.Interface);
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
            execute: vi.fn(async () => Result.ok({ levels: [], fields: SETTINGS_FIELDS }))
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
        await presenter.load({ menuId: "main", revision: options.revision ?? null });
    };

    /** The server trims the title and echoes the sent settings, with the given warnings. */
    const echoSave = (warnings: SettingsWarning[] = []): void => {
        updateMenu.mockImplementation(async (input: UpdateMenuInput) => {
            const result: MenuWriteResult = {
                menu: createMenu(input.tree, {
                    title: (input.title ?? "Main menu").trim(),
                    settings: input.settings ?? LOADED_SETTINGS
                }),
                token: createToken({ savedOn: "2026-12-05T09:30:00.000Z" }),
                warnings,
                syncModeChanged: null
            };
            return Result.ok(result);
        });
    };

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    afterEach(() => {
        presenter?.dispose();
        vi.useRealTimers();
    });

    it("starts clean with the loaded title and settings", async () => {
        await setup();

        expect(presenter.vm.dirty).toBe(false);
        expect(presenter.vm.title).toBe("Main menu");
        expect(presenter.draft.title).toBe("Main menu");
        expect(presenter.draft.settings).toEqual(LOADED_SETTINGS);
        expect(presenter.vm.menuIssues).toEqual({ title: null, settings: {} });
        expect(presenter.saveWarnings).toEqual([]);
    });

    it("a title-only edit enables Save and sends only the title", async () => {
        await setup();
        echoSave();

        presenter.setTitle("  Header  ");

        expect(presenter.vm.dirty).toBe(true);
        expect(await presenter.save()).toBe(true);
        expect(updateMenu).toHaveBeenCalledTimes(1);
        const input = updateMenu.mock.calls[0][0];
        expect(input.title).toBe("  Header  ");
        expect(Object.hasOwn(input, "settings")).toBe(false);
        expect(input.tree).toEqual(createTree());
    });

    it("a settings-only edit sends the whole settings map and no title", async () => {
        await setup();
        echoSave();

        presenter.setMenuSetting("baseUrl", "https://b.io");
        await presenter.save();

        const input = updateMenu.mock.calls[0][0];
        expect(Object.hasOwn(input, "title")).toBe(false);
        expect(input.settings).toEqual({ baseUrl: "https://b.io", trailingSlash: true });
    });

    it("a tree-only save sends neither the title nor the settings", async () => {
        await setup();
        echoSave();

        presenter.updateNode("n1", { title: "Start" });
        await presenter.save();

        const input = updateMenu.mock.calls[0][0];
        expect(Object.hasOwn(input, "title")).toBe(false);
        expect(Object.hasOwn(input, "settings")).toBe(false);
    });

    it("a save adopts the saved title and the result's warnings and clears the issues", async () => {
        await setup();
        updateMenu.mockResolvedValueOnce(Result.fail(validationError(ISSUES)));
        presenter.setTitle("  Header  ");
        await presenter.save();
        expect(presenter.vm.menuIssues.title).toBe("The menu needs a title.");
        const warnings = [warning("baseUrl"), warning("entryUrlTemplate", "node")];
        echoSave(warnings);

        expect(await presenter.save()).toBe(true);

        expect(presenter.draft.title).toBe("Header");
        expect(presenter.vm.title).toBe("Header");
        expect(presenter.vm.dirty).toBe(false);
        expect(presenter.saveWarnings).toEqual(warnings);
        expect(presenter.vm.menuIssues).toEqual({ title: null, settings: {} });
        expect(presenter.vm.nodeIssues).toEqual({});
    });

    it("a failed save keeps the draft dirty", async () => {
        await setup();
        updateMenu.mockResolvedValueOnce(
            Result.fail(new DomainError({ code: "Some/Thing/Failed", message: "Boom." }))
        );
        presenter.setTitle("Header");
        presenter.setMenuSetting("baseUrl", "https://b.io");

        expect(await presenter.save()).toBe(false);

        expect(notifier.error).toHaveBeenCalledWith("Boom.");
        expect(presenter.vm.dirty).toBe(true);
        expect(presenter.draft.title).toBe("Header");
        expect(presenter.draft.settings).toEqual({ baseUrl: "https://b.io", trailingSlash: true });
    });

    it("a stale save lists the menu title and settings first, by field label", async () => {
        await setup();
        presenter.menuSettings.ensureContext();
        await vi.waitFor(() => expect(presenter.menuSettings.vm.contextReady).toBe(true));
        updateMenu.mockResolvedValueOnce(
            Result.fail(
                new DomainError({
                    code: "NavigationMenus/Menu/Stale",
                    message: "Stale.",
                    data: { cause: "editor" }
                })
            )
        );
        presenter.updateNode("n1", { title: "Start" });
        presenter.setTitle("Header");
        presenter.setMenuSetting("baseUrl", "https://b.io");

        await presenter.save();

        const dialog = presenter.vm.dialog;
        expect(dialog?.kind).toBe("stale");
        const edits = dialog?.kind === "stale" ? dialog.edits : [];
        expect(edits).toEqual([
            { nodeId: null, title: "Menu title", description: "Title: Header" },
            { nodeId: null, title: "Menu settings", description: "Base URL changed" },
            { nodeId: "n1", title: "Start", description: "Title: Start" }
        ]);
        expect(presenter.draft.title).toBe("Header");
        expect(presenter.vm.dirty).toBe(true);
    });

    it("an unpublish with an unsaved title keeps the title and stays dirty", async () => {
        await setup({ publishedRevisionId: "main#0002" });
        unpublishMenu.mockResolvedValue(
            Result.ok({
                menu: createMenu(createTree(), { status: "unpublished" }),
                token: createToken({ publishedRevisionId: null, savedOn: "2026-12-05T09:30:00Z" }),
                warnings: [],
                syncModeChanged: null
            })
        );
        presenter.setTitle("Header");

        await presenter.unpublish();
        await presenter.confirmRevisionWrite();

        expect(unpublishMenu).toHaveBeenCalledTimes(1);
        expect(presenter.vm.status).toBe("unpublished");
        expect(presenter.draft.title).toBe("Header");
        expect(presenter.vm.title).toBe("Header");
        expect(presenter.vm.dirty).toBe(true);
    });

    it("skips the quiet reload while only the draft is dirty and keeps the leave guard on", async () => {
        vi.useFakeTimers();
        await setup({ build: BUILDING });
        getMenu.mockClear();
        presenter.setMenuSetting("baseUrl", "https://b.io");
        expect(presenter.vm.building).toBe(true);

        buildMessages.received("group-main");
        await vi.advanceTimersByTimeAsync(0);

        expect(presenter.vm.building).toBe(false);
        expect(getMenu).not.toHaveBeenCalled();
        expect(presenter.vm.dirty).toBe(true);
        expect(presenter.draft.settings.baseUrl).toBe("https://b.io");
    });

    it("maps the title and settings issues to menuIssues and override issues to the node", async () => {
        await setup();
        updateMenu.mockResolvedValueOnce(Result.fail(validationError(ISSUES)));
        presenter.setTitle("");

        await presenter.save();

        expect(presenter.vm.menuIssues).toEqual({
            title: "The menu needs a title.",
            settings: {
                baseUrl: "Base URL is invalid.",
                trailingSlash: "Trailing slash is invalid."
            }
        });
        expect(presenter.vm.nodeIssues.n1.overrides).toEqual({
            entryUrlTemplate: "Template is invalid."
        });
        expect(presenter.vm.generalIssues).toEqual([]);
        expect(notifier.error).not.toHaveBeenCalled();
        expect(notifier.errorWithAction).toHaveBeenCalledTimes(1);
        const [message, action] = notifier.errorWithAction.mock.calls[0];
        expect(message).toBe("Fix the errors in Menu settings before saving.");
        expect(action.text).toBe("Open");
        expect(presenter.menuSettings.vm.open).toBe(false);
        expect(presenter.menuSettings.vm.errorCount).toBe(3);
        action.onClick();
        expect(presenter.menuSettings.vm.open).toBe(true);
    });

    it("keeps the plain toast when only nodes have issues", async () => {
        await setup();
        updateMenu.mockResolvedValueOnce(
            Result.fail(
                validationError([
                    {
                        path: "nodes.n1.overrides.entryUrlTemplate",
                        nodeId: "n1",
                        code: "invalid",
                        message: "Template is invalid."
                    }
                ])
            )
        );
        presenter.setTitle("Other");

        await presenter.save();

        expect(notifier.error).toHaveBeenCalledWith("Fix the errors before saving.");
        expect(notifier.errorWithAction).not.toHaveBeenCalled();
    });

    it("each setter clears only its own issue entry", async () => {
        await setup();
        updateMenu.mockResolvedValueOnce(Result.fail(validationError(ISSUES)));
        presenter.setTitle("");
        await presenter.save();

        presenter.setTitle("Header");
        expect(presenter.vm.menuIssues).toEqual({
            title: null,
            settings: {
                baseUrl: "Base URL is invalid.",
                trailingSlash: "Trailing slash is invalid."
            }
        });

        presenter.setMenuSetting("baseUrl", "https://b.io");
        expect(presenter.vm.menuIssues).toEqual({
            title: null,
            settings: { trailingSlash: "Trailing slash is invalid." }
        });

        presenter.removeMenuSetting("trailingSlash");
        expect(presenter.vm.menuIssues).toEqual({ title: null, settings: {} });
        expect(presenter.vm.nodeIssues.n1.overrides).toEqual({
            entryUrlTemplate: "Template is invalid."
        });
    });

    it("a changed or removed setting drops its menu save warning only", async () => {
        await setup();
        const warnings = [
            warning("baseUrl"),
            warning("trailingSlash"),
            warning("baseUrl", "node"),
            warning("cms.entryUrlTemplate")
        ];
        echoSave(warnings);
        presenter.setTitle("Header");
        await presenter.save();

        presenter.setTitle("Footer");
        expect(presenter.saveWarnings).toEqual(warnings);

        presenter.setMenuSetting("baseUrl", "https://b.io");
        expect(presenter.saveWarnings).toEqual([
            warning("trailingSlash"),
            warning("baseUrl", "node"),
            warning("cms.entryUrlTemplate")
        ]);

        presenter.removeMenuSetting("trailingSlash");
        expect(presenter.saveWarnings).toEqual([
            warning("baseUrl", "node"),
            warning("cms.entryUrlTemplate")
        ]);
    });

    it("a changed override drops the node save warning of that node and key only", async () => {
        await setup();
        const own = warning("entryUrlTemplate", "node");
        const warnings = [
            own,
            { ...own, nodeId: "n2" },
            warning("other", "node"),
            warning("entryUrlTemplate")
        ];
        echoSave(warnings);
        presenter.setTitle("Header");
        await presenter.save();

        presenter.overrideChanged("n1", "entryUrlTemplate");

        expect(presenter.saveWarnings).toEqual([
            { ...own, nodeId: "n2" },
            warning("other", "node"),
            warning("entryUrlTemplate")
        ]);
    });

    it("a blank draft title shows the loaded title", async () => {
        await setup();

        presenter.setTitle("   ");

        expect(presenter.vm.title).toBe("Main menu");
        expect(presenter.vm.dirty).toBe(true);

        presenter.setTitle("Header");
        expect(presenter.vm.title).toBe("Header");
    });

    it("refuses the three setters without canEdit", async () => {
        await setup({ canEdit: false });

        presenter.setTitle("Header");
        presenter.setMenuSetting("baseUrl", "https://b.io");
        presenter.removeMenuSetting("trailingSlash");

        expect(presenter.draft.title).toBe("Main menu");
        expect(presenter.draft.settings).toEqual(LOADED_SETTINGS);
        expect(presenter.vm.dirty).toBe(false);
    });

    it("refuses the three setters in a revision view", async () => {
        await setup({ revision: "main#0001" });
        expect(presenter.vm.readOnlyReason).toBe("revision");

        presenter.setTitle("Header");
        presenter.setMenuSetting("baseUrl", "https://b.io");
        presenter.removeMenuSetting("trailingSlash");

        expect(presenter.draft.title).toBe("Main menu");
        expect(presenter.draft.settings).toEqual(LOADED_SETTINGS);
        expect(presenter.vm.dirty).toBe(false);
    });

    it("canReadSettings follows the settings read permission", async () => {
        await setup();
        expect(presenter.vm.canReadSettings).toBe(true);
        expect(canRead).toHaveBeenCalledWith("settings");

        await setup({ canReadSettings: false });
        expect(presenter.vm.canReadSettings).toBe(false);
    });
});
