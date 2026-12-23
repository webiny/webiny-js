import React from "react";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { autorun } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { LanguageDto } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import { NavigationMenuNotFoundError } from "~/admin/domain/errors.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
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
import { MenuEditorStatus } from "./MenuEditorStatus.js";
import type { EditorNotifier } from "./EditorNotifier.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

interface IDeferred<T> {
    promise: Promise<T>;
    resolve(value: T): void;
}

interface IDetailsOverrides {
    menuId?: string;
    title?: string;
    language?: string | null;
    status?: string;
    version?: number;
    revisionId?: string;
    tree?: EditorNode[];
    source?: string | null;
    syncMode?: string | null;
    rootMenuId?: string;
    duplicating?: boolean;
    token?: Partial<MenuEditToken>;
}

interface ISetupOptions {
    menus?: Record<string, MenuDetails | Error>;
    copies?: MenuCopiesData;
    build?: MenuBuildStatus;
    canEdit?: boolean;
    languagesFail?: boolean;
}

const node = (
    id: string,
    children: EditorNode[] = [],
    extra: Partial<EditorNode> = {}
): EditorNode => ({
    id,
    type: "group",
    title: id,
    data: {},
    extensions: {},
    children,
    ...extra
});

const createDetails = (overrides: IDetailsOverrides = {}): MenuDetails => {
    const menuId = overrides.menuId ?? "main";
    const revisionId = overrides.revisionId ?? `${menuId}#0002`;
    return {
        menu: {
            id: revisionId,
            menuId,
            version: overrides.version ?? 2,
            status: overrides.status ?? "draft",
            locked: false,
            title: overrides.title ?? "Main menu",
            language: overrides.language === undefined ? "en-US" : overrides.language,
            tree: overrides.tree ?? [node("a", [node("a1", [node("a1x")])]), node("b")],
            settings: {},
            savedOn: "2026-12-04T10:00:00.000Z",
            savedBy: null
        },
        group: {
            groupId: "group-main",
            rootMenuId: overrides.rootMenuId ?? menuId,
            slug: "main",
            duplicating: overrides.duplicating ?? false,
            slugLocked: false
        },
        record: {
            menuId,
            groupId: "group-main",
            source: overrides.source ?? null,
            syncMode: overrides.syncMode ?? null
        },
        publishedRevisionId: null,
        token: {
            systemStamp: null,
            savedOn: "2026-12-04T10:00:00.000Z",
            latestRevisionId: `${menuId}#0002`,
            publishedRevisionId: null,
            ...overrides.token
        }
    };
};

const createToken = (overrides: Partial<MenuEditToken>): MenuEditToken => ({
    systemStamp: null,
    savedOn: "2026-12-04T10:00:00.000Z",
    latestRevisionId: "main#0002",
    publishedRevisionId: null,
    ...overrides
});

const deferred = <T>(): IDeferred<T> => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

const NODE_TYPES: NodeTypeInfo[] = [
    {
        type: "group",
        label: "Group",
        group: "Basic",
        expands: false,
        overridableSettings: []
    },
    {
        type: "external",
        label: "External link",
        group: "Basic",
        expands: false,
        overridableSettings: []
    },
    {
        type: "cmsList",
        label: "Entry list",
        group: "CMS",
        expands: true,
        overridableSettings: []
    }
];

const NODE_FIELDS: NodeFieldsData = { fields: [], layout: [] };

const LANGUAGES: LanguageDto[] = [
    { id: "1", code: "en-US", name: "English (US)" },
    { id: "2", code: "de-DE", name: "Deutsch" }
];

const EMPTY_BUILD: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [],
    nodeIssues: {},
    targetTitles: {}
};

describe("MenuEditorPresenter load", () => {
    let presenter: Abstraction.Interface;
    let previewListNodes: Mock;
    let getMenu: Mock;
    let listNodeTypes: Mock;
    let listNodeFields: Mock;
    let getMenuCopies: Mock;
    let getMenuBuildStatus: Mock;
    let listLanguages: Mock;

    const setup = (options: ISetupOptions = {}): void => {
        const container = new Container();
        const menus = options.menus ?? { main: createDetails() };

        getMenu = vi.fn(async (menuId: string) => {
            const details = menus[menuId];
            if (details === undefined) {
                return Result.fail(new NavigationMenuNotFoundError(menuId));
            }
            if (details instanceof Error) {
                return Result.fail(DomainError.from(details));
            }
            return Result.ok(details);
        });
        container.registerInstance(GetMenuUseCase, {
            execute: getMenu
        } as unknown as GetMenuUseCase.Interface);

        listNodeTypes = vi.fn(async () => Result.ok(NODE_TYPES));
        container.registerInstance(ListNodeTypesUseCase, {
            execute: listNodeTypes
        } as unknown as ListNodeTypesUseCase.Interface);

        listNodeFields = vi.fn(async () => Result.ok(NODE_FIELDS));
        container.registerInstance(ListNodeFieldsUseCase, {
            execute: listNodeFields
        } as unknown as ListNodeFieldsUseCase.Interface);

        const copies = options.copies ?? { rootMenuId: "main", copies: [] };
        getMenuCopies = vi.fn(async () => Result.ok(copies));
        container.registerInstance(GetMenuCopiesUseCase, {
            execute: getMenuCopies
        } as unknown as GetMenuCopiesUseCase.Interface);

        const build = options.build ?? EMPTY_BUILD;
        getMenuBuildStatus = vi.fn(async () => Result.ok(build));
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: getMenuBuildStatus
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));

        listLanguages = vi.fn(async () =>
            options.languagesFail
                ? Result.fail(new DomainError({ message: "Languages unavailable." }))
                : Result.ok(LANGUAGES)
        );
        container.registerInstance(ListLanguagesUseCase, {
            execute: listLanguages
        } as unknown as ListLanguagesUseCase.Interface);

        const canEdit = options.canEdit ?? true;
        container.registerInstance(UpdateMenuUseCase, {
            execute: vi.fn()
        } as unknown as UpdateMenuUseCase.Interface);
        container.registerInstance(PublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as PublishMenuUseCase.Interface);
        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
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
        container.registerInstance(UnpublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as UnpublishMenuUseCase.Interface);
        container.registerInstance(DeleteMenuRevisionUseCase, {
            execute: vi.fn()
        } as unknown as DeleteMenuRevisionUseCase.Interface);
        container.registerInstance(ListMenuRevisionsUseCase, {
            execute: vi.fn(async () => Result.ok([]))
        } as unknown as ListMenuRevisionsUseCase.Interface);
        container.register(MenuBuildMessages).inSingletonScope();
        container.register(BuildStatusPresenter);
        previewListNodes = vi.fn(async () => Result.ok([]));
        container.registerInstance(PreviewListNodesUseCase, {
            execute: previewListNodes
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
    };

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("fills the view model and calls each use case once", async () => {
        setup();
        await presenter.load({ menuId: "main", revision: null });

        const vm = presenter.vm;
        expect(vm.loading).toBe(false);
        expect(vm.loadError).toBeNull();
        expect(vm.menuId).toBe("main");
        expect(vm.title).toBe("Main menu");
        expect(vm.language).toBe("en-US");
        expect(vm.languageLabel).toBe("English (US)");
        expect(vm.isCopy).toBe(false);
        expect(vm.sourceLanguageLabel).toBeNull();
        expect(vm.latestRevisionId).toBe("main#0002");
        expect(vm.publishedRevisionId).toBeNull();
        expect(vm.readOnly).toBe(false);
        expect(vm.readOnlyReason).toBeNull();
        expect(vm.viewingRevision).toBeNull();
        expect(vm.dirty).toBe(false);
        expect(vm.saving).toBe(false);
        expect(vm.tree.map(item => item.id)).toEqual(["a", "b"]);
        expect(vm.selectedId).toBe("a");
        expect(vm.nodeFields).toEqual(NODE_FIELDS);
        expect(vm.nodeTypes.map(item => item.type)).toEqual(["group", "external", "cmsList"]);
        expect(vm.canEdit).toBe(true);
        expect(vm.canPublish).toBe(true);
        expect(vm.canUnpublish).toBe(true);
        expect(vm.canDelete).toBe(true);

        expect(getMenu).toHaveBeenCalledTimes(1);
        expect(getMenu).toHaveBeenCalledWith("main", "latest");
        expect(listNodeTypes).toHaveBeenCalledTimes(1);
        expect(listNodeFields).toHaveBeenCalledTimes(1);
        expect(getMenuCopies).toHaveBeenCalledTimes(1);
        expect(getMenuCopies).toHaveBeenCalledWith("main");
        expect(getMenuBuildStatus).toHaveBeenCalledTimes(1);
        expect(getMenuBuildStatus).toHaveBeenCalledWith("main");
        expect(listLanguages).toHaveBeenCalledTimes(1);
    });

    it("describes a copy with its original and the language options", async () => {
        setup({
            menus: {
                "main-de": createDetails({
                    menuId: "main-de",
                    title: "Hauptmenü",
                    language: "de-DE",
                    source: "main",
                    syncMode: "draft",
                    rootMenuId: "main"
                })
            },
            copies: {
                rootMenuId: "main",
                root: {
                    menuId: "main",
                    title: "Main",
                    language: "en-US",
                    status: "published",
                    changesPending: false
                },
                copies: [
                    {
                        menuId: "main-de",
                        title: "Hauptmenü",
                        language: "de-DE",
                        status: "draft",
                        syncMode: "draft",
                        sourceHasChanges: false,
                        syncPending: false,
                        syncRecommended: false,
                        publishPending: false,
                        changesPending: false,
                        flags: {
                            nodes: 0,
                            translated: 0,
                            needsTranslation: 0,
                            missingTranslation: 0
                        },
                        syncError: null
                    }
                ]
            },
            build: {
                ...EMPTY_BUILD,
                languages: [
                    { menuId: "main-de", language: "de-DE", builtAt: null, error: null },
                    { menuId: "main", language: "en-US", builtAt: null, error: null }
                ]
            }
        });
        await presenter.load({ menuId: "main-de", revision: null });

        const vm = presenter.vm;
        expect(getMenuCopies).toHaveBeenCalledWith("main-de");
        expect(vm.isCopy).toBe(true);
        expect(vm.syncMode).toBe("draft");
        expect(vm.languageLabel).toBe("Deutsch");
        expect(vm.sourceLanguageLabel).toBe("English (US)");
        expect(vm.languageOptions).toEqual([
            { menuId: "main", label: "English (US) (en-US) · original", current: false },
            { menuId: "main-de", label: "Deutsch (de-DE) · copy", current: true }
        ]);
    });

    it("labels a language-less original", async () => {
        setup({
            menus: { main: createDetails({ language: null }) },
            build: {
                ...EMPTY_BUILD,
                languages: [{ menuId: "main", language: null, builtAt: null, error: null }]
            }
        });
        await presenter.load({ menuId: "main", revision: null });

        expect(presenter.vm.languageOptions).toEqual([
            { menuId: "main", label: "Any language · original", current: true }
        ]);
    });

    describe("MenuEditorStatus.ofMenu", () => {
        it("is published when the published revision is the latest", () => {
            const token = createToken({ publishedRevisionId: "main#0002" });
            expect(MenuEditorStatus.ofMenu(token, "published")).toBe("published");
        });

        it("is changesPending when the published revision is not the latest", () => {
            const token = createToken({ publishedRevisionId: "main#0001" });
            expect(MenuEditorStatus.ofMenu(token, "draft")).toBe("changesPending");
        });

        it("is unpublished when nothing is published and the latest was unpublished", () => {
            expect(MenuEditorStatus.ofMenu(createToken({}), "unpublished")).toBe("unpublished");
        });

        it("is draft when nothing is published", () => {
            expect(MenuEditorStatus.ofMenu(createToken({}), "draft")).toBe("draft");
        });
    });

    describe("MenuEditorStatus.ofRevision", () => {
        it("keeps published and unpublished", () => {
            expect(MenuEditorStatus.ofRevision("published")).toBe("published");
            expect(MenuEditorStatus.ofRevision("unpublished")).toBe("unpublished");
        });

        it("is draft for any other status", () => {
            expect(MenuEditorStatus.ofRevision("draft")).toBe("draft");
        });
    });

    it("takes the status from the token in the latest view", async () => {
        setup({
            menus: {
                main: createDetails({
                    status: "draft",
                    token: { publishedRevisionId: "main#0001" }
                })
            }
        });
        await presenter.load({ menuId: "main", revision: null });

        expect(presenter.vm.status).toBe("changesPending");
        expect(presenter.vm.publishedRevisionId).toBe("main#0001");
    });

    it("opens an older revision read-only with its own status", async () => {
        setup({
            menus: {
                main: createDetails({
                    revisionId: "main#0001",
                    version: 1,
                    status: "published",
                    token: { publishedRevisionId: "main#0001" }
                })
            }
        });
        await presenter.load({ menuId: "main", revision: "main#0001" });

        const vm = presenter.vm;
        expect(getMenu).toHaveBeenCalledWith("main", "main#0001");
        expect(vm.viewingRevision).toEqual({ id: "main#0001", version: 1, status: "published" });
        expect(vm.status).toBe("published");
        expect(vm.readOnly).toBe(true);
        expect(vm.readOnlyReason).toBe("revision");
    });

    it("treats the latest revision id in the route as the latest view", async () => {
        setup();
        await presenter.load({ menuId: "main", revision: "main#0002" });

        expect(presenter.vm.viewingRevision).toBeNull();
        expect(presenter.vm.readOnly).toBe(false);
    });

    it("is read-only without canEdit", async () => {
        setup({ canEdit: false });
        await presenter.load({ menuId: "main", revision: null });

        expect(presenter.vm.readOnly).toBe(true);
        expect(presenter.vm.readOnlyReason).toBe("permission");
    });

    it("is read-only while the group is duplicating", async () => {
        setup({ menus: { main: createDetails({ duplicating: true }) } });
        await presenter.load({ menuId: "main", revision: null });

        expect(presenter.vm.readOnly).toBe(true);
        expect(presenter.vm.readOnlyReason).toBe("duplicating");
    });

    it("opening a menu with list nodes runs no preview call", async () => {
        const list = node("news", [], { type: "cmsList" });
        setup({ menus: { main: createDetails({ tree: [node("a"), list] }) } });
        await presenter.load({ menuId: "main", revision: null });

        expect(previewListNodes).not.toHaveBeenCalled();
        expect(presenter.vm.expandedIds).toEqual([]);
        expect(presenter.generated.vm.rows).toEqual({});
    });

    it("opening a menu whose first node is a list node runs no preview call", async () => {
        const list = node("news", [], { type: "cmsList", data: { modelId: "article" } });
        setup({ menus: { main: createDetails({ tree: [list, node("a")] }) } });
        await presenter.load({ menuId: "main", revision: null });
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(presenter.vm.selectedId).toBe("news");
        expect(previewListNodes).not.toHaveBeenCalled();
        expect(presenter.listPreview.vm.visible).toBe(true);
        expect(presenter.listPreview.vm.requested).toBe(false);
    });

    it("keeps tombstones out of the tree", async () => {
        const tombstone = node("gone", [node("gone-child")], { excludedFromSync: true });
        setup({
            menus: {
                main: createDetails({ tree: [node("a", [tombstone, node("a1")]), node("b")] })
            }
        });
        await presenter.load({ menuId: "main", revision: null });

        expect(presenter.vm.tree[0].children.map(item => item.id)).toEqual(["a1"]);
        expect(presenter.vm.dirty).toBe(false);
        expect(JSON.stringify(presenter.vm.tree)).not.toContain("gone");
    });

    it("selects a node and opens its ancestors", async () => {
        setup();
        await presenter.load({ menuId: "main", revision: null });

        presenter.setExpandedIds(["b"]);
        presenter.select("a1x");

        expect(presenter.vm.selectedId).toBe("a1x");
        expect([...presenter.vm.expandedIds].sort()).toEqual(["a", "a1", "b"]);

        presenter.select(null);
        expect(presenter.vm.selectedId).toBeNull();
    });

    it("replaces the open list", async () => {
        setup();
        await presenter.load({ menuId: "main", revision: null });

        presenter.setExpandedIds(["a", "a1"]);
        presenter.setExpandedIds(["b"]);

        expect(presenter.vm.expandedIds).toEqual(["b"]);
    });

    it("merges node type registrations given after load", async () => {
        setup();
        await presenter.load({ menuId: "main", revision: null });

        const icon = React.createElement("span");
        const config: NodeTypeConfig = { type: "external", icon, description: "Any URL." };
        presenter.setNodeTypeConfigs([config]);

        const external = presenter.vm.nodeTypes.find(item => item.type === "external");
        expect(external?.label).toBe("External link");
        expect(external?.icon).toBe(icon);
        expect(external?.description).toBe("Any URL.");
        expect(external?.config).toBe(config);

        const list = presenter.vm.nodeTypes.find(item => item.type === "cmsList");
        expect(list?.config).toBeNull();
        expect(list?.icon).toBeNull();
        expect(list?.description).toBeNull();
        expect(list?.expands).toBe(true);
        expect(list?.group).toBe("CMS");
    });

    describe("init", () => {
        const createNotifier = (): EditorNotifier => ({
            success: vi.fn(),
            error: vi.fn(),
            errorWithAction: vi.fn(),
            infoWithAction: vi.fn(),
            copyText: vi.fn(async () => undefined)
        });
        const TextInput = (): null => null;
        const settingsField: SettingsFieldConfig = { key: "seo.title", input: TextInput };

        it("hands over the notifier and the configs without a load", () => {
            setup();
            const notifier = createNotifier();
            const openRevision = vi.fn();
            const icon = React.createElement("span");
            const config: NodeTypeConfig = { type: "external", icon, description: "Any URL." };

            presenter.init({
                notifier,
                openRevision,
                nodeTypeConfigs: [config],
                settingsFieldConfigs: [settingsField]
            });

            expect(presenter.notifier).toBe(notifier);
            expect(presenter.menuSettings.inputFor("seo.title")).toBe(TextInput);
            expect(getMenu).not.toHaveBeenCalled();
            expect(listNodeTypes).not.toHaveBeenCalled();
        });

        it("shows node type configs given by a later init to an observer", async () => {
            setup();
            const notifier = createNotifier();
            const openRevision = vi.fn();
            const settingsFieldConfigs = [settingsField];
            presenter.init({ notifier, openRevision, nodeTypeConfigs: [], settingsFieldConfigs });
            await presenter.load({ menuId: "main", revision: null });
            const icons: unknown[] = [];
            const dispose = autorun(() => {
                const external = presenter.vm.nodeTypes.find(item => item.type === "external");
                icons.push(external?.icon ?? null);
            });

            const icon = React.createElement("span");
            const config: NodeTypeConfig = { type: "external", icon, description: "Any URL." };
            presenter.init({
                notifier,
                openRevision,
                nodeTypeConfigs: [config],
                settingsFieldConfigs
            });
            dispose();

            expect(icons).toEqual([null, icon]);
            expect(getMenu).toHaveBeenCalledTimes(1);
        });

        it("sets the settings field configs again only when they change", () => {
            setup();
            const notifier = createNotifier();
            const openRevision = vi.fn();
            const nodeTypeConfigs: NodeTypeConfig[] = [];
            const settingsFieldConfigs = [settingsField];
            presenter.init({ notifier, openRevision, nodeTypeConfigs, settingsFieldConfigs });
            let registryReads = 0;
            const dispose = autorun(() => {
                presenter.menuSettings.inputFor("seo.title");
                registryReads++;
            });

            presenter.init({ notifier, openRevision, nodeTypeConfigs, settingsFieldConfigs });
            expect(registryReads).toBe(1);

            const nextOpener = vi.fn();
            presenter.init({
                notifier,
                openRevision: nextOpener,
                nodeTypeConfigs,
                settingsFieldConfigs
            });
            expect(registryReads).toBe(1);

            presenter.init({
                notifier,
                openRevision: nextOpener,
                nodeTypeConfigs,
                settingsFieldConfigs: [settingsField]
            });
            dispose();

            expect(registryReads).toBe(2);
            expect(getMenu).not.toHaveBeenCalled();
        });
    });

    it("resets the state when another menu loads", async () => {
        const other = deferred<Result<MenuDetails, DomainError>>();
        setup({
            menus: {
                main: createDetails(),
                footer: createDetails({ menuId: "footer", title: "Footer" })
            }
        });
        await presenter.load({ menuId: "main", revision: null });
        presenter.select("a1x");

        getMenu.mockImplementationOnce(() => other.promise);
        const loading = presenter.load({ menuId: "footer", revision: null });

        expect(presenter.vm.loading).toBe(true);
        expect(presenter.vm.menuId).toBe("footer");
        expect(presenter.vm.selectedId).toBeNull();
        expect(presenter.vm.expandedIds).toEqual([]);
        expect(presenter.vm.tree).toEqual([]);

        other.resolve(
            Result.ok(createDetails({ menuId: "footer", title: "Footer", tree: [node("f")] }))
        );
        await loading;

        expect(presenter.vm.title).toBe("Footer");
        expect(presenter.vm.selectedId).toBe("f");
    });

    it("changes nothing when a load ends after dispose", async () => {
        const slow = deferred<Result<MenuDetails, DomainError>>();
        setup();
        getMenu.mockImplementationOnce(() => slow.promise);

        const loading = presenter.load({ menuId: "main", revision: null });
        presenter.dispose();
        slow.resolve(Result.ok(createDetails()));
        await loading;

        expect(presenter.vm.tree).toEqual([]);
        expect(previewListNodes).not.toHaveBeenCalled();
    });

    it("shows a gateway error", async () => {
        setup({
            menus: {
                main: new DomainError({
                    code: "NavigationMenus/Menu/NotFound",
                    message: "Menu not found."
                })
            }
        });
        await presenter.load({ menuId: "main", revision: null });

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.loadError).toBe("Menu not found.");
        expect(presenter.vm.tree).toEqual([]);
    });

    it("shows the error of a failed read besides the menu", async () => {
        setup();
        getMenuBuildStatus.mockResolvedValueOnce(
            Result.fail(new NavigationMenuNotFoundError("main"))
        );
        await presenter.load({ menuId: "main", revision: null });

        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.loadError).toBe('Navigation menu "main" was not found.');
        expect(presenter.vm.tree).toEqual([]);
    });

    it("keeps the language codes as labels when the languages read fails", async () => {
        setup({
            menus: { main: createDetails({ language: "en-US" }) },
            languagesFail: true
        });
        await presenter.load({ menuId: "main", revision: null });

        expect(presenter.vm.loadError).toBeNull();
        expect(presenter.vm.loading).toBe(false);
        expect(presenter.vm.languageLabel).toBe("en-US");
    });
});
