// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { within } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";
import type { MenuSettingsLevel } from "~/admin/domain/settings/MenuSettingsContext.js";
import { TRAILING_SLASH_LABELS } from "~/admin/settingsFields/TrailingSlashOptions.js";
import { TrailingSlashSettingInput } from "~/admin/settingsFields/TrailingSlashSettingInput.js";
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
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions/index.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { MenuEditorPresenter as Abstraction } from "~/admin/presentation/MenuEditor/abstractions.js";
import { BuildStatusPresenter } from "~/admin/presentation/MenuEditor/BuildStatus/BuildStatusPresenter.js";
import { GeneratedRowsPresenter } from "~/admin/presentation/MenuEditor/GeneratedRows/GeneratedRowsPresenter.js";
import { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/ListPreviewPresenter.js";
import { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/MenuEditorPresenter.js";
import { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/MenuSettingsPresenter.js";
import { NodeFormPresenter } from "~/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.js";
import { RevisionsPresenter } from "~/admin/presentation/MenuEditor/Revisions/RevisionsPresenter.js";
import { MenuSettingsDrawer } from "./MenuSettingsDrawer.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error_outline.svg", () => ({ ReactComponent: () => null }));

interface ISetupOptions {
    canEdit?: boolean;
    copy?: boolean;
    slugLocked?: boolean;
    settings?: Record<string, unknown>;
    loadError?: string;
    /** The menu's language; its level in the context holds `languageValues`. */
    language?: string;
    languageValues?: Record<string, unknown>;
}

interface ISetupResult {
    presenter: Abstraction.Interface;
    loadMenuSettings: Mock;
    changeMenuSlug: Mock;
    onOpenLevel: Mock;
}

const entryNode = (id: string, title: string): EditorNode => ({
    id,
    type: "entry",
    title,
    data: {},
    overrides: { url: `/${id}` },
    extensions: {},
    children: []
});

const NODE_TYPES: NodeTypeInfo[] = [
    {
        type: "entry",
        label: "Entry",
        group: null,
        languageAware: false,
        expands: false,
        overridableSettings: [{ overrideKey: "url", settingKey: "trailingSlash" }]
    }
];

const BUILT: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [],
    nodeIssues: {},
    targetTitles: {}
};

const CONTEXT: MenuSettingsContext = {
    levels: [{ level: "global", values: { trailingSlash: "add" } }],
    fields: [
        { key: "baseUrl", label: "Base URL", group: "URLs", description: null },
        { key: "trailingSlash", label: "Trailing slash", group: "URLs", description: null }
    ]
};

const createDetails = (settings: Record<string, unknown>, options: ISetupOptions): MenuDetails => ({
    menu: {
        id: "main#0001",
        menuId: "main",
        version: 1,
        status: "draft",
        locked: false,
        title: "Main menu",
        language: options.language ?? null,
        tree: [entryNode("e1", "Alpha")],
        settings,
        savedOn: "2026-12-04T10:00:00.000Z",
        savedBy: null
    },
    group: {
        groupId: "group-main",
        rootMenuId: "main",
        slug: "main-nav",
        duplicating: false,
        slugLocked: options.slugLocked ?? false
    },
    record: {
        menuId: "main",
        groupId: "group-main",
        source: options.copy ? "root" : null,
        syncMode: options.copy ? "draft" : null
    },
    publishedRevisionId: null,
    token: {
        systemStamp: null,
        savedOn: "2026-12-04T10:00:00.000Z",
        latestRevisionId: "main#0001",
        publishedRevisionId: null
    }
});

beforeAll(() => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };
    Element.prototype.scrollIntoView ??= () => undefined;
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.releasePointerCapture ??= () => undefined;
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const renderDrawer = async (options: ISetupOptions = {}): Promise<ISetupResult> => {
    const container = new Container();
    const details = createDetails(options.settings ?? {}, options);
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
    const languages = options.language ? [{ id: "2", code: options.language, name: "German" }] : [];
    container.registerInstance(ListLanguagesUseCase, {
        execute: vi.fn(async () => Result.ok(languages))
    } as unknown as ListLanguagesUseCase.Interface);
    container.registerInstance(UpdateMenuUseCase, {
        execute: vi.fn()
    } as unknown as UpdateMenuUseCase.Interface);
    container.registerInstance(PublishMenuUseCase, {
        execute: vi.fn()
    } as unknown as PublishMenuUseCase.Interface);
    container.registerInstance(UnpublishMenuUseCase, {
        execute: vi.fn()
    } as unknown as UnpublishMenuUseCase.Interface);
    container.registerInstance(DeleteMenuRevisionUseCase, {
        execute: vi.fn()
    } as unknown as DeleteMenuRevisionUseCase.Interface);
    container.registerInstance(ListMenuRevisionsUseCase, {
        execute: vi.fn(async () => Result.ok([]))
    } as unknown as ListMenuRevisionsUseCase.Interface);
    container.registerInstance(RebuildMenuUseCase, {
        execute: vi.fn(async () => Result.ok(true))
    } as unknown as RebuildMenuUseCase.Interface);
    container.registerInstance(StopMenuBuildUseCase, {
        execute: vi.fn(async () => Result.ok(true))
    } as unknown as StopMenuBuildUseCase.Interface);
    container.registerInstance(PreviewListNodesUseCase, {
        execute: vi.fn(async () => Result.ok([]))
    } as unknown as PreviewListNodesUseCase.Interface);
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
    const loadMenuSettings = vi.fn(async () => {
        if (options.loadError) {
            return Result.fail(new DomainError({ message: options.loadError }));
        }
        if (options.language) {
            const languageLevel: MenuSettingsLevel = {
                level: "language",
                values: options.languageValues ?? {}
            };
            return Result.ok({ ...CONTEXT, levels: [languageLevel, ...CONTEXT.levels] });
        }
        return Result.ok(CONTEXT);
    });
    container.registerInstance(LoadMenuSettingsUseCase, {
        execute: loadMenuSettings
    } as unknown as LoadMenuSettingsUseCase.Interface);
    container.register(MenuBuildMessages).inSingletonScope();
    container.register(BuildStatusPresenter);
    container.register(RevisionsPresenter);
    container.register(GeneratedRowsPresenter);
    container.registerInstance(FormModelFactory, createTestFormModelFactory());
    container.register(NodeFormPresenter);
    container.register(ListPreviewPresenter);
    container.register(MenuSettingsPresenter);
    registerLanguageCopiesFakes(container);
    registerCopyEditorFakes(container);
    container.register(LanguageCopiesPresenter);
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
    } as unknown as CheckMenuSlugUseCase.Interface);
    const changeMenuSlug = vi.fn(async (groupId: string, slug: string) =>
        Result.ok({ ...details.group, groupId, slug })
    );
    container.registerInstance(ChangeMenuSlugUseCase, {
        execute: changeMenuSlug
    } as unknown as ChangeMenuSlugUseCase.Interface);
    container.registerInstance(DuplicateMenuGroupUseCase, {
        execute: vi.fn()
    } as unknown as DuplicateMenuGroupUseCase.Interface);
    container.register(DuplicateMenuPresenter);
    PendingRevisionIssuesFeature.register(container);
    container.register(MenuEditorPresenter);
    const presenter = container.resolve(Abstraction);
    presenter.setSettingsFieldConfigs([
        {
            key: "trailingSlash",
            input: TrailingSlashSettingInput,
            emptyValue: "leave",
            valueLabels: TRAILING_SLASH_LABELS
        }
    ]);
    await presenter.load({ menuId: "main", revision: null });
    const onOpenLevel = vi.fn();
    render(
        <AdminUiProvider>
            <MenuSettingsDrawer presenter={presenter} onOpenLevel={onOpenLevel} />
        </AdminUiProvider>
    );
    act(() => {
        presenter.menuSettings.open();
    });
    await screen.findByText("Menu settings");
    return { presenter, loadMenuSettings, changeMenuSlug, onOpenLevel };
};

const openUrlsTab = async (): Promise<void> => {
    const tab = screen.getByRole("tab", { name: "URLs" });
    act(() => {
        fireEvent.mouseDown(tab);
    });
    await waitFor(() => expect(tab.getAttribute("aria-selected")).toBe("true"));
};

/** The "Why this value?" trigger of the field whose combobox is named `label`. */
const chainTrigger = async (label: string): Promise<HTMLElement> => {
    const combobox = await screen.findByRole("combobox", { name: new RegExp(label) });
    let field: HTMLElement | null = combobox.parentElement;
    while (field && !within(field).queryByRole("button", { name: "Why this value?" })) {
        field = field.parentElement;
    }
    if (!field) {
        throw new Error(`No "Why this value?" for ${label}.`);
    }
    return within(field).getByRole("button", { name: "Why this value?" });
};

const textbox = (name: string): HTMLInputElement =>
    screen.getByRole<HTMLInputElement>("textbox", { name: new RegExp(name) });

describe("MenuSettingsDrawer", () => {
    it("shows the General tab: the title input and the identifier", async () => {
        const { presenter } = await renderDrawer();

        expect(screen.getByRole("tab", { name: "General" }).getAttribute("aria-selected")).toBe(
            "true"
        );
        const title = textbox("Menu title");
        expect(title.value).toBe("Main menu");
        const identifier = textbox("Identifier");
        expect(identifier.value).toBe("main-nav");

        fireEvent.change(title, { target: { value: "Header" } });

        expect(presenter.draft.title).toBe("Header");
        expect(presenter.vm.dirty).toBe(true);
    });

    it("changes the identifier of an unbuilt original at once", async () => {
        const { presenter, changeMenuSlug } = await renderDrawer();
        const identifier = textbox("Identifier");
        const change = (): HTMLButtonElement =>
            screen.getByRole<HTMLButtonElement>("button", { name: "Change identifier" });
        expect(identifier.readOnly).toBe(false);
        expect(identifier.disabled).toBe(false);
        expect(change().disabled).toBe(true);
        expect(screen.getByText("The website loads this menu by its identifier.")).toBeTruthy();

        fireEvent.change(identifier, { target: { value: "header-nav" } });

        expect(await screen.findByText("Available")).toBeTruthy();
        await waitFor(() => expect(change().disabled).toBe(false));
        fireEvent.click(change());

        await waitFor(() =>
            expect(changeMenuSlug).toHaveBeenCalledWith("group-main", "header-nav")
        );
        await waitFor(() => expect(presenter.vm.identifier).toBe("header-nav"));
        expect(presenter.vm.dirty).toBe(false);
    });

    it("shows a locked identifier read-only with the duplicate link", async () => {
        const { presenter } = await renderDrawer({ slugLocked: true });

        const identifier = textbox("Identifier");
        expect(identifier.value).toBe("main-nav");
        expect(identifier.readOnly).toBe(true);
        expect(
            screen.getByText(
                "Locked since the first build, so website code that loads this menu keeps working."
            )
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Change identifier" })).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Duplicate as new menu" }));

        await waitFor(() => expect(presenter.duplicate.vm.open).toBe(true));
        expect(presenter.duplicate.vm.title).toBe("Main menu (copy)");
    });

    it("disables the duplicate link while the editor is dirty", async () => {
        const { presenter } = await renderDrawer({ slugLocked: true });

        fireEvent.change(textbox("Menu title"), { target: { value: "Header" } });

        const link = screen.getByRole<HTMLButtonElement>("button", {
            name: "Duplicate as new menu"
        });
        expect(link.disabled).toBe(true);
        expect(screen.getByText("Save or discard your changes first.")).toBeTruthy();
        fireEvent.click(link);
        expect(presenter.duplicate.vm.open).toBe(false);
    });

    it("shows a copy's identifier read-only with its note", async () => {
        await renderDrawer({ copy: true });

        const identifier = textbox("Identifier");
        expect(identifier.value).toBe("main-nav");
        expect(identifier.readOnly).toBe(true);
        expect(screen.getByText("Copies use the original's identifier.")).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Change identifier" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Duplicate as new menu" })).toBeNull();
    });

    it("shows the URL rows with their source and the downstream overrides", async () => {
        const { presenter } = await renderDrawer({ settings: { baseUrl: "https://a.io" } });

        await openUrlsTab();

        expect(await screen.findByText("Set for this menu")).toBeTruthy();
        expect(screen.getByText("From site-wide")).toBeTruthy();
        expect(screen.getByText("1 node overrides this further: Alpha")).toBeTruthy();
        expect(screen.queryByText("Base URL is not set, so menu URLs are relative.")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Override for this menu" }));

        expect(presenter.draft.settings.trailingSlash).toBe("add");
    });

    it("links a site-wide winner of the chain to the site-wide settings, with the value label", async () => {
        const { onOpenLevel } = await renderDrawer({ language: "de" });

        await openUrlsTab();

        fireEvent.click(await chainTrigger("Trailing slash"));
        const siteWide = await screen.findByText("Site-wide");
        expect(siteWide.parentElement?.textContent).toContain("Always add");
        expect(screen.queryByText("add")).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Open site-wide settings" }));
        expect(onOpenLevel).toHaveBeenCalledWith("global");
    });

    it("links a language winner of the chain to that language's settings", async () => {
        const { onOpenLevel } = await renderDrawer({
            language: "de",
            languageValues: { trailingSlash: "remove" }
        });

        await openUrlsTab();

        fireEvent.click(await chainTrigger("Trailing slash"));
        fireEvent.click(await screen.findByRole("button", { name: "Open German settings" }));
        expect(onOpenLevel).toHaveBeenCalledWith("language:de");
    });

    it("has no settings link when the menu's own value wins", async () => {
        await renderDrawer({ language: "de", settings: { trailingSlash: "remove" } });

        await openUrlsTab();

        fireEvent.click(await chainTrigger("Trailing slash"));
        expect(await screen.findByText("Used")).toBeTruthy();
        expect(screen.queryByRole("button", { name: /^Open .* settings$/ })).toBeNull();
    });

    it("warns when the base URL resolves to nothing", async () => {
        await renderDrawer();

        await openUrlsTab();

        const text = await screen.findByText("Base URL is not set, so menu URLs are relative.");
        expect(text).toBeTruthy();
        const alert = text.closest("[role=alert]");
        expect(alert?.className).toContain("text-sm");
    });

    it("shows a failed load and tries again", async () => {
        const { loadMenuSettings } = await renderDrawer({
            loadError: "Couldn't load the menu settings."
        });

        await openUrlsTab();
        expect(await screen.findByText("Couldn't load the menu settings.")).toBeTruthy();
        loadMenuSettings.mockResolvedValueOnce(Result.ok(CONTEXT));

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(await screen.findByText("From site-wide")).toBeTruthy();
        expect(loadMenuSettings).toHaveBeenCalledTimes(2);
    });

    it("disables every control in a read-only editor", async () => {
        await renderDrawer({ canEdit: false, settings: { baseUrl: "https://a.io" } });

        expect(textbox("Menu title").disabled).toBe(true);
        expect(textbox("Identifier").disabled).toBe(true);
        const change = screen.getByRole<HTMLButtonElement>("button", {
            name: "Change identifier"
        });
        expect(change.disabled).toBe(true);
        await openUrlsTab();
        await screen.findByText("Set for this menu");

        const reset = screen.getByRole<HTMLButtonElement>("button", { name: "Reset" });
        const override = screen.getByRole<HTMLButtonElement>("button", {
            name: "Override for this menu"
        });
        expect(reset.disabled).toBe(true);
        expect(override.disabled).toBe(true);
        expect(textbox("Base URL").disabled).toBe(true);
    });

    it("closes through the drawer", async () => {
        const { presenter } = await renderDrawer();

        fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

        await waitFor(() => expect(presenter.menuSettings.vm.open).toBe(false));
    });
});
