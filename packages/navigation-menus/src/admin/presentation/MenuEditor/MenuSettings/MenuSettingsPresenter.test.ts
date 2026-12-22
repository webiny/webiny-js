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
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { SettingContextInput } from "~/admin/config/SettingContextInput.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuEditToken } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionData } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";
import type { MenuSettingsLevel } from "~/admin/domain/settings/MenuSettingsContext.js";
import type { SettingsFieldInfo } from "~/admin/domain/settings/SettingsFieldInfo.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import { ChangeMenuSlugUseCase } from "~/admin/features/ChangeMenuSlug/abstractions/index.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { DuplicateMenuGroupUseCase } from "~/admin/features/DuplicateMenuGroup/abstractions/index.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions/index.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions/index.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions/index.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions/index.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions/index.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions/index.js";
import { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import type { UpdateMenuInput } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { MenuEditorPresenter as EditorAbstraction } from "~/admin/presentation/MenuEditor/abstractions.js";
import { BuildStatusPresenter } from "~/admin/presentation/MenuEditor/BuildStatus/BuildStatusPresenter.js";
import { GeneratedRowsPresenter } from "~/admin/presentation/MenuEditor/GeneratedRows/GeneratedRowsPresenter.js";
import { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/ListPreviewPresenter.js";
import type { GatewayValidationIssue } from "~/admin/presentation/MenuEditor/ValidationIssues.js";
import { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/MenuEditorPresenter.js";
import { NodeFormPresenter } from "~/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.js";
import { RevisionsPresenter } from "~/admin/presentation/MenuEditor/Revisions/RevisionsPresenter.js";
import type { MenuSettingsPresenter as Abstraction } from "./abstractions.js";
import { MenuSettingsPresenter } from "./MenuSettingsPresenter.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

interface ISetupOptions {
    canEdit?: boolean;
    /** Opens this older revision instead of the latest. */
    revision?: string;
    settings?: Record<string, unknown>;
    tree?: EditorNode[];
    levels?: MenuSettingsLevel[];
    loadError?: string;
    segmentsError?: string;
    extraFields?: SettingsFieldInfo[];
}

const PER_MODEL_KEY = "cms.models.*.entryUrlTemplate";
const ARTICLE_KEY = "cms.models.article.entryUrlTemplate";
const DEFAULT_KEY = "cms.entryUrlTemplate";

const FIELDS: SettingsFieldInfo[] = [
    { key: "baseUrl", label: "Base URL", group: "URLs", description: null },
    { key: "trailingSlash", label: "Trailing slash", group: "URLs", description: null },
    { key: DEFAULT_KEY, label: "Default entry URL", group: "CMS", description: null },
    { key: PER_MODEL_KEY, label: "Entry URL", group: "CMS", description: null }
];

const GLOBAL: MenuSettingsLevel = {
    level: "global",
    values: { baseUrl: "https://site.io", trailingSlash: "add", [ARTICLE_KEY]: "/a/{slug}" }
};

const LANGUAGE: MenuSettingsLevel = { level: "language", values: { trailingSlash: "remove" } };

const LOADED_SETTINGS: Record<string, unknown> = { baseUrl: "https://a.io" };

/** A CMS-like ranking: a default key at node level checks the node's model key first. */
const CMS_FIELD: SettingsFieldConfig = {
    key: DEFAULT_KEY,
    cascadeKeys: (input: SettingContextInput) => {
        const modelId = input.node?.data.modelId;
        if (input.level === "node" && typeof modelId === "string") {
            return [`cms.models.${modelId}.entryUrlTemplate`, DEFAULT_KEY];
        }
        return [input.settingKey];
    }
};

const PER_MODEL_FIELD: SettingsFieldConfig = {
    key: PER_MODEL_KEY,
    emptyValue: "/{slug}",
    cascadeKeys: (input: SettingContextInput) => [input.settingKey, DEFAULT_KEY]
};

/** A node-level key for the trailing slash that outranks the menu's own value. */
const TRAILING_SLASH_FIELD: SettingsFieldConfig = {
    key: "trailingSlash",
    cascadeKeys: (input: SettingContextInput) => {
        if (input.level === "node") {
            return ["trailingSlash.article", input.settingKey];
        }
        return [input.settingKey];
    }
};

const entryNode = (id: string, title: string, overridden: boolean): EditorNode => ({
    id,
    type: "entry",
    title,
    data: { modelId: "article" },
    overrides: overridden ? { entryUrlTemplate: `/${id}` } : undefined,
    extensions: {},
    children: []
});

const groupNode = (id: string, children: EditorNode[] = []): EditorNode => ({
    id,
    type: "group",
    title: id.toUpperCase(),
    data: {},
    extensions: {},
    children
});

const NODE_TYPES: NodeTypeInfo[] = [
    {
        type: "group",
        label: "Group",
        group: "Basic",
        languageAware: false,
        expands: false,
        overridableSettings: []
    },
    {
        type: "entry",
        label: "Entry",
        group: "CMS",
        languageAware: true,
        expands: false,
        overridableSettings: [{ overrideKey: "entryUrlTemplate", settingKey: DEFAULT_KEY }]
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

const createToken = (overrides: Partial<MenuEditToken> = {}): MenuEditToken => ({
    systemStamp: null,
    savedOn: "2026-12-04T10:00:00.000Z",
    latestRevisionId: "main#0002",
    publishedRevisionId: null,
    ...overrides
});

const createMenu = (
    tree: EditorNode[],
    settings: Record<string, unknown>,
    id = "main#0002"
): MenuRevisionData => ({
    id,
    menuId: "main",
    version: id === "main#0002" ? 2 : 1,
    status: "draft",
    locked: false,
    title: "Main menu",
    language: "en-US",
    tree,
    settings,
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null
});

const createDetails = (options: ISetupOptions): MenuDetails => {
    const tree = options.tree ?? [groupNode("n1")];
    const settings = options.settings ?? LOADED_SETTINGS;
    return {
        menu: createMenu(tree, settings, options.revision ?? "main#0002"),
        group: {
            groupId: "group-main",
            rootMenuId: "main",
            slug: "main",
            duplicating: false,
            slugLocked: false
        },
        record: { menuId: "main", groupId: "group-main", source: null, syncMode: null },
        publishedRevisionId: null,
        token: createToken()
    };
};

const warning = (key: string): SettingsWarning => ({
    level: "menu",
    language: null,
    nodeId: null,
    key,
    code: "unsafe",
    message: `${key} looks wrong.`
});

const ISSUES: GatewayValidationIssue[] = [
    { path: "title", code: "required", message: "The menu needs a title." },
    { path: "settings.baseUrl", code: "invalid", message: "Base URL is invalid." }
];

const validationError = (): DomainError =>
    new DomainError({
        code: "NavigationMenus/Menu/ValidationError",
        message: "Validation failed.",
        data: { issues: ISSUES }
    });

describe("MenuSettingsPresenter", () => {
    let editor: EditorAbstraction.Interface;
    let presenter: Abstraction.Interface;
    let loadMenuSettings: Mock;
    let listSegments: Mock;
    let previewListNodes: Mock;
    let updateMenu: Mock;
    let canEdit: Mock;
    let checkMenuSlug: Mock;

    const setup = async (options: ISetupOptions = {}): Promise<void> => {
        const container = new Container();
        const details = createDetails(options);

        container.registerInstance(GetMenuUseCase, {
            execute: vi.fn(async () => Result.ok(details))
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
        container.registerInstance(GetMenuBuildStatusUseCase, {
            execute: vi.fn(async () => Result.ok(BUILT))
        } as unknown as GetMenuBuildStatusUseCase.Interface);
        container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
        container.registerInstance(ListLanguagesUseCase, {
            execute: vi.fn(async () =>
                Result.ok([{ id: "1", code: "en-US", name: "English (US)" }])
            )
        } as unknown as ListLanguagesUseCase.Interface);

        const context: MenuSettingsContext = {
            levels: options.levels ?? [LANGUAGE, GLOBAL],
            fields: [...FIELDS, ...(options.extraFields ?? [])]
        };
        loadMenuSettings = vi.fn(async () => {
            if (options.loadError) {
                return Result.fail(new DomainError({ message: options.loadError }));
            }
            return Result.ok(context);
        });
        container.registerInstance(LoadMenuSettingsUseCase, {
            execute: loadMenuSettings
        } as unknown as LoadMenuSettingsUseCase.Interface);
        listSegments = vi.fn(async () => {
            if (options.segmentsError) {
                return Result.fail(new DomainError({ message: options.segmentsError }));
            }
            return Result.ok([{ value: "article", label: "Article" }]);
        });
        container.registerInstance(SettingKeySegments, {
            prefix: "cms.models",
            label: "Per model",
            list: listSegments
        } as unknown as SettingKeySegments.Interface);

        updateMenu = vi.fn();
        container.registerInstance(UpdateMenuUseCase, {
            execute: updateMenu
        } as unknown as UpdateMenuUseCase.Interface);
        container.registerInstance(PublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as PublishMenuUseCase.Interface);
        container.registerInstance(UnpublishMenuUseCase, {
            execute: vi.fn()
        } as unknown as UnpublishMenuUseCase.Interface);

        canEdit = vi.fn(() => options.canEdit ?? true);
        container.registerInstance(NavigationMenuPermissions, {
            canRead: vi.fn(() => true),
            canEdit,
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
        previewListNodes = vi.fn(async () => Result.ok([]));
        container.registerInstance(PreviewListNodesUseCase, {
            execute: previewListNodes
        } as unknown as PreviewListNodesUseCase.Interface);
        container.register(RevisionsPresenter);
        container.register(GeneratedRowsPresenter);
        container.registerInstance(FormModelFactory, createTestFormModelFactory());
        container.register(NodeFormPresenter);
        container.register(ListPreviewPresenter);
        container.register(MenuSettingsPresenter);
        registerLanguageCopiesFakes(container);
        registerCopyEditorFakes(container);
        container.register(LanguageCopiesPresenter);
        checkMenuSlug = vi.fn(async () => Result.ok({ available: true, takenByTitle: null }));
        container.registerInstance(CheckMenuSlugUseCase, {
            execute: checkMenuSlug
        } as unknown as CheckMenuSlugUseCase.Interface);
        container.registerInstance(ChangeMenuSlugUseCase, {
            execute: vi.fn()
        } as unknown as ChangeMenuSlugUseCase.Interface);
        container.registerInstance(DuplicateMenuGroupUseCase, {
            execute: vi.fn()
        } as unknown as DuplicateMenuGroupUseCase.Interface);
        container.register(DuplicateMenuPresenter);
        PendingRevisionIssuesFeature.register(container);
        container.register(MenuEditorPresenter);
        editor = container.resolve(EditorAbstraction);
        editor.setSettingsFieldConfigs([CMS_FIELD, PER_MODEL_FIELD, TRAILING_SLASH_FIELD]);
        presenter = editor.menuSettings;
        await editor.load({ menuId: "main", revision: options.revision ?? null });
    };

    const openLoaded = async (): Promise<void> => {
        presenter.open();
        await vi.waitFor(() => expect(presenter.vm.contextLoading).toBe(false));
    };

    const rowOf = (key: string) => {
        const rows = presenter.vm.sections.flatMap(section => [
            ...section.rows,
            ...section.segmentGroups.flatMap(group => group.items.flatMap(item => item.rows))
        ]);
        const row = rows.find(item => item.key === key);
        if (!row) {
            throw new Error(`Row ${key} not found.`);
        }
        return row;
    };

    const failSave = async (): Promise<void> => {
        updateMenu.mockResolvedValueOnce(Result.fail(validationError()));
        editor.setTitle("Header");
        await editor.save();
    };

    beforeEach(() => {
        vi.restoreAllMocks();
    });

    afterEach(() => {
        editor?.dispose();
    });

    it("loads the context once per visit, on the first open, with the segments", async () => {
        await setup();
        expect(loadMenuSettings).not.toHaveBeenCalled();

        await openLoaded();
        presenter.close();
        presenter.open();
        presenter.ensureContext();

        expect(loadMenuSettings).toHaveBeenCalledTimes(1);
        expect(loadMenuSettings).toHaveBeenCalledWith("main");
        expect(listSegments).toHaveBeenCalledTimes(1);
        expect(presenter.vm.contextReady).toBe(true);
        expect(presenter.vm.open).toBe(true);
    });

    it("ensureContext loads without opening the drawer, and the open reuses it", async () => {
        await setup();

        presenter.ensureContext();
        await vi.waitFor(() => expect(presenter.vm.contextReady).toBe(true));
        presenter.open();

        expect(loadMenuSettings).toHaveBeenCalledTimes(1);
        expect(presenter.fieldFor("baseUrl")?.label).toBe("Base URL");
    });

    it("lists a failed segment provider again on retry, once while it runs", async () => {
        await setup();
        listSegments.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Models failed." }))
        );
        await openLoaded();
        const group = () =>
            presenter.vm.sections.flatMap(section => section.segmentGroups)[0] ?? null;
        expect(group()?.error).toBe("Models failed.");

        presenter.retrySegments("cms.models");
        presenter.retrySegments("cms.models");
        await vi.waitFor(() => expect(group()?.error).toBeNull());

        expect(listSegments).toHaveBeenCalledTimes(2);
    });

    it("labels a node override with the segment of its first cascade key once loaded", async () => {
        const node = entryNode("e1", "Alpha", true);
        await setup({ tree: [node] });
        presenter.ensureContext();
        await vi.waitFor(() => expect(presenter.vm.contextReady).toBe(true));

        expect(presenter.overrideLabelParts(node, DEFAULT_KEY)).toEqual({
            field: "Entry URL",
            segment: "Article"
        });
        expect(listSegments).toHaveBeenCalledTimes(1);
    });

    it("labels a node override without the segment when the segments failed", async () => {
        const node = entryNode("e1", "Alpha", true);
        await setup({ tree: [node], segmentsError: "Models failed." });
        await openLoaded();

        expect(presenter.overrideLabelParts(node, DEFAULT_KEY)).toEqual({
            field: "Entry URL",
            segment: null
        });
    });

    it("labels a node override without the suffix when the model is missing", async () => {
        const node: EditorNode = { ...entryNode("e1", "Alpha", true), data: { modelId: "page" } };
        await setup({ tree: [node] });
        presenter.ensureContext();
        await vi.waitFor(() => expect(presenter.vm.contextReady).toBe(true));

        expect(presenter.overrideLabelParts(node, DEFAULT_KEY)).toEqual({
            field: "Entry URL",
            segment: null
        });
    });

    it("keeps the field's own label when the first cascade key matches no wildcard field", async () => {
        const node = groupNode("n1");
        await setup({ tree: [node] });
        presenter.ensureContext();
        await vi.waitFor(() => expect(presenter.vm.contextReady).toBe(true));

        expect(presenter.overrideLabelParts(node, DEFAULT_KEY)).toEqual({
            field: "Default entry URL",
            segment: null
        });
    });

    it("keeps the field's own label when the node has no cascade keys", async () => {
        const node: EditorNode = { ...groupNode("n1"), type: "ghost" };
        await setup({ tree: [node] });
        presenter.ensureContext();
        await vi.waitFor(() => expect(presenter.vm.contextReady).toBe(true));

        expect(presenter.overrideLabelParts(node, DEFAULT_KEY)).toEqual({
            field: "Default entry URL",
            segment: null
        });
    });

    it("ignores a field whose star is not a whole segment", async () => {
        const odd = "other.*x.template";
        const node = groupNode("n1");
        await setup({
            tree: [node],
            extraFields: [{ key: odd, label: "Odd", group: "CMS", description: null }]
        });
        await openLoaded();

        expect(presenter.overrideLabelParts(node, odd)).toEqual({ field: "Odd", segment: null });
    });

    it("runs no list preview query when the drawer opens", async () => {
        await setup();
        previewListNodes.mockClear();

        await openLoaded();

        expect(previewListNodes).not.toHaveBeenCalled();
    });

    it("gives the language level the menu's language", async () => {
        await setup();
        await openLoaded();

        const row = rowOf("trailingSlash");
        expect(row.source).toEqual({ text: "From English (US)", variant: "neutral-light" });
        expect(row.inheritedValue).toBe("remove");
        const language = row.chain.find(entry => entry.level.level === "language");
        expect(language?.level.language).toBe("en-US");
    });

    it("treats a missing language level as empty", async () => {
        await setup({ levels: [GLOBAL] });
        await openLoaded();

        const row = rowOf("trailingSlash");
        expect(row.source?.text).toBe("From site-wide");
        const language = row.chain.find(entry => entry.level.level === "language");
        expect(language?.level).toEqual({ level: "language", language: "en-US", values: {} });
    });

    it("shows a failed load and loads again on retry", async () => {
        await setup({ loadError: "Couldn't load the menu settings." });
        await openLoaded();

        expect(presenter.vm.contextError).toBe("Couldn't load the menu settings.");
        expect(presenter.vm.contextReady).toBe(false);
        expect(presenter.contextError).toBe("Couldn't load the menu settings.");
        expect(presenter.contextReady).toBe(false);

        loadMenuSettings.mockResolvedValueOnce(
            Result.ok<MenuSettingsContext>({ levels: [GLOBAL], fields: FIELDS })
        );
        presenter.retry();
        await vi.waitFor(() => expect(presenter.vm.contextReady).toBe(true));

        expect(loadMenuSettings).toHaveBeenCalledTimes(2);
        expect(presenter.vm.contextError).toBeNull();
        expect(presenter.contextError).toBeNull();
        expect(presenter.contextReady).toBe(true);
    });

    it("shows the menu scope: a set row resets, an inherited row overrides", async () => {
        await setup();
        await openLoaded();

        const baseUrl = rowOf("baseUrl");
        expect(baseUrl.set).toBe(true);
        expect(baseUrl.source?.text).toBe("Set for this menu");
        expect(baseUrl.actionText).toBe("Reset");
        const trailingSlash = rowOf("trailingSlash");
        expect(trailingSlash.set).toBe(false);
        expect(trailingSlash.actionText).toBe("Override for this menu");
        expect(rowOf(ARTICLE_KEY).source?.text).toBe("From site-wide");
    });

    it("Override for this menu copies the inherited value, Reset removes the key", async () => {
        await setup();
        await openLoaded();

        presenter.setOwn("trailingSlash");
        expect(editor.draft.settings.trailingSlash).toBe("remove");
        expect(rowOf("trailingSlash").source?.text).toBe("Set for this menu");

        presenter.reset("baseUrl");
        expect(Object.hasOwn(editor.draft.settings, "baseUrl")).toBe(false);
        expect(rowOf("baseUrl").source?.text).toBe("From site-wide");
        expect(editor.vm.dirty).toBe(true);
    });

    it("Override of a per-model row copies the menu's own default, as the row shows", async () => {
        await setup({ settings: { [DEFAULT_KEY]: "/menu/{slug}" } });
        await openLoaded();
        expect(rowOf(ARTICLE_KEY).inheritedValue).toBe("/menu/{slug}");

        presenter.setOwn(ARTICLE_KEY);

        expect(editor.draft.settings[ARTICLE_KEY]).toBe("/menu/{slug}");
    });

    it("Override with nothing inherited writes the registration's empty value", async () => {
        await setup();
        await openLoaded();

        presenter.setOwn("cms.models.page.entryUrlTemplate");

        expect(editor.draft.settings["cms.models.page.entryUrlTemplate"]).toBe("/{slug}");
    });

    it("keeps an emptied menu value as an empty string", async () => {
        await setup();
        await openLoaded();

        presenter.setValue("baseUrl", "");

        expect(editor.draft.settings.baseUrl).toBe("");
        expect(rowOf("baseUrl").set).toBe(true);
    });

    it("warns while baseUrl resolves to nothing and stops once it is set", async () => {
        await setup({ settings: {}, levels: [LANGUAGE] });
        await openLoaded();

        expect(presenter.vm.baseUrlMissing).toBe(true);

        presenter.setOwn("baseUrl");
        presenter.setValue("baseUrl", "https://b.io");

        expect(presenter.vm.baseUrlMissing).toBe(false);
    });

    it("gives the rows the menu's effective base URL for the preview", async () => {
        const node = entryNode("e1", "Alpha", true);
        await setup({ tree: [node] });
        await openLoaded();

        expect(rowOf(ARTICLE_KEY).baseUrl).toBe("https://a.io");
        expect(presenter.baseUrlFor(node)).toBe("https://a.io");
        presenter.setValue("baseUrl", "https://b.io");
        expect(rowOf(ARTICLE_KEY).baseUrl).toBe("https://b.io");
        presenter.reset("baseUrl");
        expect(rowOf(ARTICLE_KEY).baseUrl).toBe("https://site.io");
        expect(presenter.baseUrlFor(node)).toBe("https://site.io");
    });

    it("resolves the trailing slash from node, menu, language, then site-wide", async () => {
        const node = entryNode("e1", "Alpha", true);
        await setup({
            tree: [node],
            settings: { trailingSlash: "leave", "trailingSlash.article": "add" }
        });
        await openLoaded();

        expect(presenter.trailingSlashFor(node)).toBe("add");
        expect(presenter.trailingSlashFor(null)).toBe("leave");

        presenter.reset("trailingSlash");
        expect(presenter.trailingSlashFor(null)).toBe("remove");
    });

    it("takes the site-wide trailing slash when no other level has one", async () => {
        await setup({ settings: {}, levels: [GLOBAL] });
        await openLoaded();

        expect(presenter.trailingSlashFor(null)).toBe("add");
    });

    it("takes the language's base URL over the site-wide one", async () => {
        const language: MenuSettingsLevel = {
            level: "language",
            values: { baseUrl: "https://de.site.io" }
        };
        await setup({ settings: {}, levels: [language, GLOBAL] });
        await openLoaded();

        expect(rowOf(ARTICLE_KEY).baseUrl).toBe("https://de.site.io");
    });

    it("gives no base URL when no level has one", async () => {
        await setup({ settings: {}, levels: [LANGUAGE] });
        await openLoaded();

        expect(rowOf(ARTICLE_KEY).baseUrl).toBeNull();
    });

    it("does not warn about baseUrl while one level has it", async () => {
        await setup({ settings: {} });
        await openLoaded();

        expect(presenter.vm.baseUrlMissing).toBe(false);
    });

    it("names the nodes that override a row further, through cascadeKeys", async () => {
        const tree = [
            entryNode("e1", "Alpha", true),
            groupNode("g1", [
                entryNode("e2", "Beta", true),
                entryNode("e3", "", true),
                entryNode("e4", "Delta", true)
            ]),
            entryNode("e5", "Epsilon", false)
        ];
        await setup({ tree });
        await openLoaded();

        const { downstream } = presenter.vm;
        expect(downstream[ARTICLE_KEY]).toBe(
            "4 nodes override this further: Alpha, Beta, Entry and 1 more"
        );
        expect(downstream[DEFAULT_KEY]).toBe(
            "4 nodes override this further: Alpha, Beta, Entry and 1 more"
        );
        expect(downstream.baseUrl).toBeUndefined();
    });

    it("names one node in the singular", async () => {
        await setup({ tree: [entryNode("e1", "Alpha", true), entryNode("e2", "Beta", false)] });
        await openLoaded();

        expect(presenter.vm.downstream[ARTICLE_KEY]).toBe("1 node overrides this further: Alpha");
    });

    it("shows a menu save warning on its row until that key changes", async () => {
        await setup();
        updateMenu.mockImplementation(async (input: UpdateMenuInput) => {
            const result: MenuWriteResult = {
                menu: createMenu(input.tree, input.settings ?? LOADED_SETTINGS),
                token: createToken({ savedOn: "2026-12-05T09:30:00.000Z" }),
                warnings: [warning("baseUrl"), warning("trailingSlash")],
                syncModeChanged: null
            };
            return Result.ok(result);
        });
        editor.setTitle("Header");
        await editor.save();
        await openLoaded();

        expect(rowOf("baseUrl").warnings).toEqual(["baseUrl looks wrong."]);
        expect(rowOf("trailingSlash").warnings).toEqual(["trailingSlash looks wrong."]);

        presenter.setValue("baseUrl", "https://b.io");

        expect(rowOf("baseUrl").warnings).toEqual([]);
        expect(rowOf("trailingSlash").warnings).toEqual(["trailingSlash looks wrong."]);
    });

    it("edits the title through the host and shows its save issue", async () => {
        await setup();

        presenter.setTitle("Footer");
        expect(editor.draft.title).toBe("Footer");
        expect(presenter.vm.title).toBe("Footer");
        expect(presenter.vm.identifier.value).toBe("main");

        await failSave();
        expect(presenter.vm.titleError).toBe("The menu needs a title.");
        expect(presenter.vm.errorCount).toBe(2);

        presenter.setTitle("Header");
        expect(presenter.vm.titleError).toBeNull();
        expect(presenter.vm.errorCount).toBe(1);
    });

    it("shows a setting's save issue on its row; an edit clears it", async () => {
        await setup();
        await failSave();
        await openLoaded();

        expect(rowOf("baseUrl").error).toBe("Base URL is invalid.");

        presenter.setValue("baseUrl", "https://b.io");

        expect(rowOf("baseUrl").error).toBeNull();
    });

    it("is read-only in a revision view", async () => {
        await setup({ revision: "main#0001" });
        await openLoaded();

        expect(presenter.vm.readOnly).toBe(true);
        expect(rowOf("baseUrl").readOnly).toBe(true);
    });

    it("is read-only while the editor saves, and edits change nothing", async () => {
        await setup();
        await openLoaded();
        let finishSave = (_result: unknown): void => {};
        updateMenu.mockImplementationOnce(
            () =>
                new Promise(resolve => {
                    finishSave = resolve;
                })
        );
        editor.setTitle("Header");
        const saving = editor.save();

        expect(editor.vm.saving).toBe(true);
        expect(presenter.vm.readOnly).toBe(true);
        expect(rowOf("baseUrl").readOnly).toBe(true);

        presenter.setTitle("Other");

        expect(editor.draft.title).toBe("Header");

        finishSave(Result.fail(validationError()));
        await saving;

        expect(presenter.vm.readOnly).toBe(false);
    });

    it("is read-only without canEdit on menus", async () => {
        await setup({ canEdit: false });
        await openLoaded();

        expect(presenter.vm.readOnly).toBe(true);
        expect(rowOf("trailingSlash").readOnly).toBe(true);
    });

    it("a drawer edit in a read-only editor changes nothing and clears no issue", async () => {
        await setup();
        await failSave();
        await openLoaded();
        // Permissions are not observable: a selection change makes the editor read them again.
        canEdit.mockReturnValue(false);
        editor.select(null);
        const settings = editor.draft.settings;

        presenter.setTitle("Other");
        presenter.setOwn("trailingSlash");
        presenter.reset("baseUrl");
        presenter.setValue("baseUrl", "https://b.io");

        expect(presenter.vm.readOnly).toBe(true);
        expect(editor.draft.title).toBe("Header");
        expect(editor.draft.settings).toBe(settings);
        expect(presenter.vm.titleError).toBe("The menu needs a title.");
        expect(rowOf("baseUrl").error).toBe("Base URL is invalid.");
    });

    it("resolves a node's inherited value from the working menu draft down", async () => {
        const node = entryNode("e1", "Alpha", true);
        await setup({ tree: [node] });
        presenter.ensureContext();
        await vi.waitFor(() => expect(presenter.vm.contextReady).toBe(true));

        expect(presenter.inheritedFor(node, DEFAULT_KEY)?.value).toBe("/a/{slug}");
        expect(presenter.fieldFor(ARTICLE_KEY)?.label).toBe("Entry URL");

        // The first level with either key wins: the menu's default beats the site-wide model key.
        presenter.setValue(DEFAULT_KEY, "/menu/{slug}");
        expect(presenter.inheritedFor(node, DEFAULT_KEY)?.value).toBe("/menu/{slug}");
        // On one level the model key beats the default.
        presenter.setValue(ARTICLE_KEY, "/menu-article/{slug}");

        const resolved = presenter.inheritedFor(node, DEFAULT_KEY);
        expect(resolved?.value).toBe("/menu-article/{slug}");
        expect(resolved?.level.level).toBe("menu");
        const levels = presenter.chainFor(node, DEFAULT_KEY).map(entry => entry.level.level);
        expect(levels).toEqual(["menu", "language", "global"]);
        expect(presenter.nodeEmptyValue(ARTICLE_KEY)).toBe("/{slug}");
    });

    it("dispose disposes its identifier check: no timer left, no check made", async () => {
        await setup();
        vi.useFakeTimers();
        try {
            presenter.setIdentifier("header");
            expect(vi.getTimerCount()).toBe(1);

            presenter.dispose();
            await vi.advanceTimersByTimeAsync(1000);

            expect(vi.getTimerCount()).toBe(0);
            expect(checkMenuSlug).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });
});
