// @vitest-environment jsdom
import React, { useState } from "react";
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
import { CompositionProvider } from "@webiny/app";
import { DiContainerProvider } from "@webiny/app";
import { Properties } from "@webiny/react-properties";
import { LocalStorageFeature } from "@webiny/app/features/localStorage/feature.js";
import type { RouteTransitionGuardConfig } from "@webiny/app/features/router/abstractions.js";
import { RouterPresenter } from "@webiny/app/features/router/abstractions.js";
import { RouteElementRegistry } from "@webiny/app/presentation/router/abstractions.js";
import { DialogsContext } from "@webiny/app-admin/components/Dialogs/DialogsContext.js";
import { useHotkeys } from "@webiny/app-admin/hooks/useHotkeys.js";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import { NavigationMenusConfig } from "~/admin/config/NavigationMenusConfig.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { CheckMenuSlugUseCase } from "~/admin/features/CheckMenuSlug/abstractions/index.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions/index.js";
import { DeleteMenuUseCase } from "~/admin/features/DeleteMenu/abstractions/index.js";
import { DetachMenuCopyUseCase } from "~/admin/features/DetachMenuCopy/abstractions/index.js";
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
import type { UpdateMenuInput } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions/index.js";
import { Routes } from "~/admin/routes.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { MenuEditorPresenterFeature } from "~/admin/presentation/MenuEditor/feature.js";
import { MenuEditorView } from "./MenuEditorView.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/arrow_back.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/history.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/category.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/add.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_horiz.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/visibility.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/refresh.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/visibility_off.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/drag_indicator.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_vert.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_left.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/schedule.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/language.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error_outline.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/settings.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/notifications_active.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/link_off.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/delete.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/content_copy.svg", () => ({ ReactComponent: () => null }));

interface ISetupOptions {
    menuId?: string;
    revision?: string | null;
    canEdit?: boolean;
    canPublish?: boolean;
    canDelete?: boolean;
    withHotkeyLayer?: boolean;
    /** The original's language; null for a language-less menu. */
    language?: string | null;
    copies?: MenuCopiesData;
    revisions?: MenuRevisionItem[];
    /** The latest revision is the published one; else nothing is published. */
    published?: boolean;
    /** The route's `drawer` param. */
    drawer?: "settings" | null;
    /** The group is being duplicated. */
    duplicating?: boolean;
}

interface ITestDialog {
    title: React.ReactNode;
    acceptLabel?: React.ReactNode;
    cancelLabel?: React.ReactNode;
    onAccept?: (data: Record<string, unknown>) => void;
    onClose?: () => void;
}

interface INavigation {
    route: unknown;
    params: unknown;
}

interface IViewProps {
    menuId: string;
    revision: string | null;
    drawer?: "settings" | null;
}

type UpdateMenuFn = (input: UpdateMenuInput) => Promise<unknown>;

interface ISetupResult {
    presenter: () => MenuEditorPresenter.Interface;
    router: FakeRouter;
    getMenu: ReturnType<typeof vi.fn>;
    updateMenu: Mock<UpdateMenuFn>;
    publishMenu: ReturnType<typeof vi.fn>;
    rebuildMenu: ReturnType<typeof vi.fn>;
    loadMenuSettings: ReturnType<typeof vi.fn>;
    detachMenuCopy: ReturnType<typeof vi.fn>;
    deleteMenu: ReturnType<typeof vi.fn>;
    paletteKey: ReturnType<typeof vi.fn>;
    rerender: (props: IViewProps) => void;
}

const node = (id: string, title: string, children: EditorNode[] = []): EditorNode => ({
    id,
    type: "group",
    title,
    data: {},
    extensions: {},
    children
});

const createTree = (): EditorNode[] => [
    node("about", "About", [node("company", "Company")]),
    node("contact", "Contact"),
    node("legal", "Legal")
];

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

const BUILT_AT = "2026-12-04T09:00:00.000Z";

const createDetails = (
    menuId: string,
    language: string | null,
    tree: EditorNode[],
    version = 2
): MenuDetails => ({
    menu: {
        id: `${menuId}#000${version}`,
        menuId,
        version,
        status: "draft",
        locked: false,
        title: menuId === "main" ? "Main menu" : "Hauptmenü",
        language,
        tree,
        settings: {},
        savedOn: "2026-12-04T10:00:00.000Z",
        savedBy: null
    },
    group: {
        groupId: "group-main",
        rootMenuId: "main",
        slug: "main",
        duplicating: false,
        slugLocked: false
    },
    record: {
        menuId,
        groupId: "group-main",
        source: menuId === "main" ? null : "main",
        syncMode: menuId === "main" ? null : "draft"
    },
    publishedRevisionId: null,
    token: {
        systemStamp: null,
        savedOn: "2026-12-04T10:00:00.000Z",
        latestRevisionId: `${menuId}#0002`,
        publishedRevisionId: null
    }
});

/** The same details with their latest revision published. */
const withLatestPublished = (details: MenuDetails): MenuDetails => ({
    ...details,
    publishedRevisionId: details.token.latestRevisionId,
    token: { ...details.token, publishedRevisionId: details.token.latestRevisionId }
});

const BUILD: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [
        { menuId: "main", language: "en-US", builtAt: BUILT_AT, error: null },
        { menuId: "main-de", language: "de-DE", builtAt: BUILT_AT, error: null }
    ],
    nodeIssues: {},
    targetTitles: {}
};

const COPIES: MenuCopiesData = {
    rootMenuId: "main",
    root: { menuId: "main", title: "Main", language: "en-US", status: "published" },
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
            flags: { nodes: 0, translated: 0, needsTranslation: 0, missingTranslation: 0 },
            syncError: null
        }
    ]
};

/** Blocks a transition while any guard says so, as the admin router does. */
class FakeRouter {
    public guards: RouteTransitionGuardConfig[] = [];
    public navigations: INavigation[] = [];
    private pending: INavigation | null = null;

    public goToRoute = vi.fn((route: unknown, params?: unknown): void => {
        const blocking = this.guards.find(guard => guard.guard());
        if (blocking) {
            this.pending = { route, params };
            blocking.onBlocked({
                confirm: () => this.confirmTransition(),
                cancel: () => this.cancelTransition()
            } as unknown as Parameters<RouteTransitionGuardConfig["onBlocked"]>[0]);
            return;
        }
        this.navigations.push({ route, params });
    });

    public addTransitionGuard = (config: RouteTransitionGuardConfig): (() => void) => {
        this.guards.push(config);
        return () => {
            this.guards = this.guards.filter(guard => guard !== config);
        };
    };

    public confirmTransition = (): void => {
        if (this.pending) {
            this.navigations.push(this.pending);
        }
        this.pending = null;
    };

    public cancelTransition = (): void => {
        this.pending = null;
    };

    /** The editor reads the matched route through `useRoute`. */
    public vm = { currentRoute: undefined };
    public replacedParams: unknown[] = [];
    public replaceRouteParams = vi.fn((cb: (params: Record<string, string>) => unknown) => {
        this.replacedParams.push(cb({ menuId: "main", drawer: "settings" }));
    });
    public setRouteParams = vi.fn();
    public goBack = vi.fn();
    public getLink = vi.fn(() => "/navigation/menus/editor");
    public isTransitionBlocked = vi.fn(() => false);
    public unblockTransition = vi.fn();
    public bootstrap = vi.fn();
}

/** The admin dialogs, reduced to a title and its two actions. */
const TestDialogs = ({ children }: ITestDialogsProps) => {
    const [dialog, setDialog] = useState<ITestDialog | null>(null);
    const context = {
        showDialog: (params: ITestDialog) => {
            setDialog(params);
            return () => setDialog(null);
        },
        closeAllDialogs: () => setDialog(null),
        openNamedDialog: () => undefined,
        closeNamedDialog: () => undefined
    } as unknown as DialogsContext;
    return (
        <DialogsContext.Provider value={context}>
            {children}
            {dialog ? (
                <div role={"alertdialog"}>
                    <span>{dialog.title}</span>
                    <button
                        onClick={() => {
                            setDialog(null);
                            dialog.onAccept?.({});
                            dialog.onClose?.();
                        }}
                    >
                        {dialog.acceptLabel}
                    </button>
                    <button
                        onClick={() => {
                            setDialog(null);
                            dialog.onClose?.();
                        }}
                    >
                        {dialog.cancelLabel}
                    </button>
                </div>
            ) : null}
        </DialogsContext.Provider>
    );
};

interface ITestDialogsProps {
    children: React.ReactNode;
}

interface IHotkeyLayerProps {
    onKey: () => void;
    children: React.ReactNode;
}

/** A layer above any the editor could use, as the admin command palette registers. */
const HotkeyLayer = ({ onKey, children }: IHotkeyLayerProps) => {
    useHotkeys({ zIndex: 1000, keys: { "mod+k": onKey } });
    return <>{children}</>;
};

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

const renderView = async (options: ISetupOptions = {}): Promise<ISetupResult> => {
    const container = new Container();
    const canEdit = options.canEdit ?? true;
    const canPublish = options.canPublish ?? true;
    const canDelete = options.canDelete ?? true;
    // A detached copy reads as an original of its own group from then on.
    const detachedIds = new Set<string>();
    const readDetails = (menuId: string, revision: string): MenuDetails => {
        const language = menuId === "main" ? (options.language ?? "en-US") : "de-DE";
        if (menuId === "main" && options.language === null) {
            return createDetails(menuId, null, createTree());
        }
        if (revision === "main#0001") {
            return createDetails(menuId, language, createTree(), 1);
        }
        const tree = menuId === "main" ? createTree() : [node("produkte", "Produkte")];
        return createDetails(menuId, language, tree);
    };
    const getMenu = vi.fn(async (menuId: string, revision: string) => {
        const details = readDetails(menuId, revision);
        if (detachedIds.has(menuId)) {
            details.record = { ...details.record, source: null, syncMode: null };
        }
        if (options.duplicating) {
            details.group = { ...details.group, duplicating: true };
        }
        return Result.ok(options.published ? withLatestPublished(details) : details);
    });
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
        execute: vi.fn(async () => Result.ok(options.copies ?? COPIES))
    } as unknown as GetMenuCopiesUseCase.Interface);
    container.registerInstance(GetMenuBuildStatusUseCase, {
        execute: vi.fn(async () => Result.ok(BUILD))
    } as unknown as GetMenuBuildStatusUseCase.Interface);
    container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
    container.registerInstance(ListLanguagesUseCase, {
        execute: vi.fn(async () =>
            Result.ok([
                { id: "1", code: "en-US", name: "English (US)" },
                { id: "2", code: "de-DE", name: "Deutsch" }
            ])
        )
    } as unknown as ListLanguagesUseCase.Interface);
    const updateMenu = vi.fn(async (input: UpdateMenuInput) => {
        const result: MenuWriteResult = {
            menu: { ...createDetails(input.menuId, "en-US", input.tree).menu, version: 3 },
            token: {
                ...input.token,
                savedOn: "2026-12-04T11:00:00.000Z",
                latestRevisionId: `${input.menuId}#0002`
            },
            warnings: [],
            syncModeChanged: null
        };
        return Result.ok(result);
    });
    container.registerInstance(UpdateMenuUseCase, {
        execute: updateMenu
    } as unknown as UpdateMenuUseCase.Interface);
    const publishMenu = vi.fn();
    container.registerInstance(PublishMenuUseCase, {
        execute: publishMenu
    } as unknown as PublishMenuUseCase.Interface);
    container.registerInstance(UnpublishMenuUseCase, {
        execute: vi.fn()
    } as unknown as UnpublishMenuUseCase.Interface);
    container.registerInstance(DeleteMenuRevisionUseCase, {
        execute: vi.fn()
    } as unknown as DeleteMenuRevisionUseCase.Interface);
    container.registerInstance(ListMenuRevisionsUseCase, {
        execute: vi.fn(async () => Result.ok(options.revisions ?? []))
    } as unknown as ListMenuRevisionsUseCase.Interface);
    const rebuildMenu = vi.fn(async () => Result.ok(true));
    container.registerInstance(RebuildMenuUseCase, {
        execute: rebuildMenu
    } as unknown as RebuildMenuUseCase.Interface);
    container.registerInstance(StopMenuBuildUseCase, {
        execute: vi.fn(async () => Result.ok(true))
    } as unknown as StopMenuBuildUseCase.Interface);
    container.registerInstance(PreviewListNodesUseCase, {
        execute: vi.fn(async () => Result.ok([]))
    } as unknown as PreviewListNodesUseCase.Interface);
    container.registerInstance(NavigationMenuPermissions, {
        canRead: vi.fn(() => true),
        canEdit: vi.fn(() => canEdit),
        canCreate: vi.fn(() => true),
        canPublish: vi.fn(() => canPublish),
        canUnpublish: vi.fn(() => true),
        canDelete: vi.fn(() => canDelete)
    } as unknown as NavigationMenuPermissions.Interface);
    const loadMenuSettings = vi.fn(async () =>
        Result.ok({
            levels: [],
            fields: [{ key: "baseUrl", label: "Base URL", group: "URLs", description: null }]
        })
    );
    container.registerInstance(LoadMenuSettingsUseCase, {
        execute: loadMenuSettings
    } as unknown as LoadMenuSettingsUseCase.Interface);
    registerLanguageCopiesFakes(container);
    registerCopyEditorFakes(container);
    registerIdentifierFakes(container);
    container.registerInstance(CheckMenuSlugUseCase, {
        execute: vi.fn(async () => Result.ok({ available: true, takenByTitle: null }))
    } as unknown as CheckMenuSlugUseCase.Interface);
    const detachMenuCopy = vi.fn(async (menuId: string, slug: string) => {
        detachedIds.add(menuId);
        return Result.ok({
            groupId: menuId,
            rootMenuId: menuId,
            slug,
            duplicating: false,
            slugLocked: false
        });
    });
    container.registerInstance(DetachMenuCopyUseCase, {
        execute: detachMenuCopy
    } as unknown as DetachMenuCopyUseCase.Interface);
    const deleteMenu = vi.fn(async () => Result.ok(undefined));
    container.registerInstance(DeleteMenuUseCase, {
        execute: deleteMenu
    } as unknown as DeleteMenuUseCase.Interface);
    container.register(MenuBuildMessages).inSingletonScope();
    PendingRevisionIssuesFeature.register(container);
    LocalStorageFeature.register(container, { prefix: "test" });
    container.registerInstance(FormModelFactory, createTestFormModelFactory());
    const router = new FakeRouter();
    container.registerInstance(RouterPresenter, router as unknown as RouterPresenter.Interface);
    container.registerInstance(RouteElementRegistry, {
        register: vi.fn()
    } as unknown as RouteElementRegistry.Interface);

    const resolve = vi.spyOn(MenuEditorPresenterFeature, "resolve");
    const paletteKey = vi.fn();

    const tree = (props: IViewProps) => {
        const view = (
            <MenuEditorView
                menuId={props.menuId}
                revision={props.revision}
                drawer={props.drawer ?? null}
            />
        );
        return (
            <CompositionProvider>
                {/* The admin's config root: the editor declares its breadcrumb into it. */}
                <Properties name={"AdminConfig"}>
                    <AdminUiProvider>
                        <DiContainerProvider container={container}>
                            <TestDialogs>
                                <NavigationMenusConfig>
                                    <NavigationMenusConfig.NodeType
                                        type={"group"}
                                        linkless={true}
                                    />
                                </NavigationMenusConfig>
                                {options.withHotkeyLayer ? (
                                    <HotkeyLayer onKey={paletteKey}>{view}</HotkeyLayer>
                                ) : (
                                    view
                                )}
                            </TestDialogs>
                        </DiContainerProvider>
                    </AdminUiProvider>
                </Properties>
            </CompositionProvider>
        );
    };

    const result = render(
        tree({
            menuId: options.menuId ?? "main",
            revision: options.revision ?? null,
            drawer: options.drawer ?? null
        })
    );
    await screen.findByRole("heading", { level: 5 });
    await waitFor(() => expect(screen.queryByText(/Live · built/)).not.toBeNull());

    return {
        // A route change mounts a new editor with its own presenter: the last one is shown.
        presenter: () => resolve.mock.results.at(-1)?.value.presenter,
        router,
        getMenu,
        updateMenu,
        publishMenu,
        rebuildMenu,
        loadMenuSettings,
        detachMenuCopy,
        deleteMenu,
        paletteKey,
        rerender: (props: IViewProps) => result.rerender(tree(props))
    };
};

/** A keydown at the page; returns the event to read `defaultPrevented`. */
const press = (key: string, modifiers: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...modifiers
    });
    act(() => {
        document.body.dispatchEvent(event);
    });
    return event;
};

const pressSave = (): KeyboardEvent => press("s", { ctrlKey: true });

// `hidden`: an open dialog marks the rest of the page `aria-hidden`.
const treeArea = (): HTMLElement =>
    screen.getByRole("group", { name: "Main menu nodes", hidden: true });

const pressOnTree = (key: string, modifiers: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...modifiers
    });
    act(() => {
        treeArea().dispatchEvent(event);
    });
    return event;
};

const saveButton = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>("button", { name: "Save" });

/** The reason a disabled action gives to assistive technology (`aria-describedby`). */
const describedReason = (element: HTMLElement): string | null => {
    const id = element.closest("[aria-describedby]")?.getAttribute("aria-describedby");
    return id ? (document.getElementById(id)?.textContent ?? null) : null;
};

const makeDirty = (presenter: MenuEditorPresenter.Interface): void => {
    act(() => {
        presenter.updateNode("contact", { title: "Contact us" });
    });
};

/** The language switcher; the node form's "Node type" select is the other combobox. */
const LANGUAGE_SWITCHER = { name: (name: string) => !name.includes("Node type") };

const openLanguageOptions = async (): Promise<void> => {
    const trigger = screen.getByRole("combobox", LANGUAGE_SWITCHER);
    act(() => {
        fireEvent.keyDown(trigger, { key: "Enter" });
    });
    await screen.findByRole("option", { name: "Deutsch (de-DE) · copy" });
};

const pickLanguage = async (label: string): Promise<void> => {
    await openLanguageOptions();
    const option = screen.getByRole("option", { name: label });
    act(() => {
        fireEvent.keyDown(option, { key: "Enter" });
    });
};

/** The node form's Title input of the selected Contact node. */
const contactTitleInput = (): HTMLElement | undefined =>
    screen
        .getAllByRole<HTMLInputElement>("textbox", { hidden: true })
        .find(element => element.value === "Contact");

const revisionItem = (version: number, status: string): MenuRevisionItem => ({
    id: `main#${String(version).padStart(4, "0")}`,
    version,
    status,
    savedOn: "2026-12-04T10:00:00.000Z",
    savedBy: null,
    bySync: false
});

const contactTitleError = (): DomainError =>
    new DomainError({
        code: "NavigationMenus/Menu/ValidationError",
        message: "Validation failed.",
        data: {
            issues: [
                {
                    path: "nodes.contact.title",
                    nodeId: "contact",
                    code: "required",
                    message: "Enter a title."
                }
            ]
        }
    });

/** The closest ancestor matching the selector, which the test expects to exist. */
const closestOf = (element: HTMLElement, selector: string): HTMLElement => {
    const found = element.closest<HTMLElement>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
};

describe("MenuEditorView", () => {
    it("shows the title, the status, the languages and the build status", async () => {
        await renderView();

        expect(screen.getByRole("heading", { level: 5 }).textContent).toBe("Main menu");
        expect(screen.getByText("Draft")).toBeTruthy();
        expect(screen.getByText(/Live · built/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Revisions" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Back to menus" })).toBeTruthy();

        expect(screen.queryByRole("button", { name: "Reset" })).toBeNull();
        await openLanguageOptions();
        expect(
            screen.getByRole("option", { name: "English (US) (en-US) · original" })
        ).toBeTruthy();
        expect(screen.getByRole("option", { name: "Deutsch (de-DE) · copy" })).toBeTruthy();
    });

    it("shows the language switcher only when the menu has a language or copies", async () => {
        const noCopies: MenuCopiesData = {
            rootMenuId: "main",
            root: { menuId: "main", title: "Main", language: "en-US", status: "published" },
            copies: []
        };

        await renderView({ copies: noCopies });
        expect(screen.queryByRole("combobox", LANGUAGE_SWITCHER)).not.toBeNull();
        cleanup();

        await renderView({ language: null });
        expect(screen.queryByRole("combobox", LANGUAGE_SWITCHER)).not.toBeNull();
        cleanup();

        await renderView({ language: null, copies: noCopies });
        expect(screen.queryByRole("combobox", LANGUAGE_SWITCHER)).toBeNull();
    });

    it("saves on Save and on Ctrl+S once there is a change", async () => {
        const { presenter, updateMenu } = await renderView();

        expect(saveButton().disabled).toBe(true);
        makeDirty(presenter());
        expect(saveButton().disabled).toBe(false);

        fireEvent.click(saveButton());
        await waitFor(() => expect(updateMenu).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(saveButton().disabled).toBe(true));

        act(() => {
            presenter().updateNode("legal", { title: "Imprint" });
        });
        const event = pressSave();
        expect(event.defaultPrevented).toBe(true);
        await waitFor(() => expect(updateMenu).toHaveBeenCalledTimes(2));
    });

    it("Ctrl+S saves by the physical key on a non-Latin layout", async () => {
        const { presenter, updateMenu } = await renderView();

        makeDirty(presenter());
        const event = press("ы", { ctrlKey: true, code: "KeyS" });

        expect(event.defaultPrevented).toBe(true);
        await waitFor(() => expect(updateMenu).toHaveBeenCalledTimes(1));
    });

    it("raises the browser's leave prompt on tab close only while dirty", async () => {
        const { presenter } = await renderView();
        const unload = (): Event => {
            const event = new Event("beforeunload", { cancelable: true });
            act(() => {
                window.dispatchEvent(event);
            });
            return event;
        };

        expect(unload().defaultPrevented).toBe(false);

        makeDirty(presenter());
        expect(unload().defaultPrevented).toBe(true);

        act(() => {
            void presenter().save();
        });
        await waitFor(() => expect(presenter().vm.dirty).toBe(false));
        expect(unload().defaultPrevented).toBe(false);
    });

    it("Ctrl+S still saves below a higher hotkey layer, whose own key still works", async () => {
        const { presenter, updateMenu, paletteKey } = await renderView({ withHotkeyLayer: true });

        makeDirty(presenter());
        const event = pressSave();
        expect(event.defaultPrevented).toBe(true);
        await waitFor(() => expect(updateMenu).toHaveBeenCalledTimes(1));

        // `useHotkeys` (is-hotkey) matches on the key code.
        press("k", { ctrlKey: true, keyCode: 75, which: 75 });
        expect(paletteKey).toHaveBeenCalledTimes(1);
    });

    it("Ctrl+S in a revision view makes no call, shows the read-only alert and no Save", async () => {
        const { presenter, updateMenu, router } = await renderView({ revision: "main#0001" });

        expect(
            screen.getByText("You're viewing revision 1. Open the latest revision to edit.")
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
        expect(presenter().vm.readOnly).toBe(true);

        const event = pressSave();
        expect(event.defaultPrevented).toBe(true);
        expect(updateMenu).not.toHaveBeenCalled();

        expect(screen.queryByRole("button", { name: "Open latest" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "Back to latest" }));
        expect(router.navigations).toEqual([{ route: Routes.Editor, params: { menuId: "main" } }]);
    });

    it("hides Back to latest on the latest revision", async () => {
        await renderView();

        expect(screen.queryByRole("button", { name: "Back to latest" })).toBeNull();
    });

    it("Ctrl+S without canEdit makes no call", async () => {
        const { updateMenu } = await renderView({ canEdit: false });

        expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
        const event = pressSave();
        expect(event.defaultPrevented).toBe(true);
        expect(updateMenu).not.toHaveBeenCalled();
    });

    it("shows why Publish is disabled without canPublish", async () => {
        await renderView({ canPublish: false });

        const publish = screen.getByRole<HTMLButtonElement>("button", { name: "Publish" });
        expect(publish.disabled).toBe(true);
        expect(describedReason(publish)).toBe("You are not allowed to publish menus.");
    });

    it("Rebuild calls the use case", async () => {
        const { rebuildMenu } = await renderView({ published: true });

        fireEvent.click(screen.getByRole("button", { name: "Rebuild" }));
        await waitFor(() => expect(rebuildMenu).toHaveBeenCalledWith("main"));
    });

    it("disables Rebuild with nothing published and describes why", async () => {
        const { rebuildMenu } = await renderView();

        const rebuild = screen.getByRole<HTMLButtonElement>("button", { name: "Rebuild" });
        expect(rebuild.disabled).toBe(true);
        expect(describedReason(rebuild)).toBe("Publish the menu first.");
        fireEvent.click(rebuild);
        expect(rebuildMenu).not.toHaveBeenCalled();
    });

    it("Alt+ArrowUp on the tree moves the selected node up", async () => {
        const { presenter } = await renderView();

        pressOnTree("ArrowDown");
        expect(presenter().vm.selectedId).toBe("contact");

        const event = pressOnTree("ArrowUp", { altKey: true });
        expect(event.defaultPrevented).toBe(true);
        expect(presenter().vm.tree.map(item => item.id)).toEqual(["contact", "about", "legal"]);
        expect(presenter().vm.selectedId).toBe("contact");
        expect(presenter().vm.dirty).toBe(true);
    });

    it("keys typed in the search input do not move or reselect nodes", async () => {
        const { presenter } = await renderView();

        pressOnTree("ArrowDown");
        expect(presenter().vm.selectedId).toBe("contact");

        const search = screen.getByRole("textbox", { name: "Search titles, targets, URLs" });
        const keys: KeyboardEventInit[] = [
            { key: "ArrowDown" },
            { key: "Tab" },
            { key: "ArrowUp", altKey: true }
        ];
        for (const init of keys) {
            const event = new KeyboardEvent("keydown", {
                bubbles: true,
                cancelable: true,
                ...init
            });
            act(() => {
                search.dispatchEvent(event);
            });
            expect(event.defaultPrevented).toBe(false);
        }

        expect(presenter().vm.selectedId).toBe("contact");
        expect(presenter().vm.tree.map(item => item.id)).toEqual(["about", "contact", "legal"]);
        expect(presenter().vm.dirty).toBe(false);
    });

    it("tree keys and Ctrl+S do nothing while a dialog is open", async () => {
        const { presenter, updateMenu } = await renderView();

        expect(presenter().vm.selectedId).toBe("about");
        pressOnTree("ArrowDown");
        expect(presenter().vm.selectedId).toBe("contact");

        makeDirty(presenter());
        fireEvent.click(screen.getByRole("button", { name: "Add node" }));
        expect(presenter().vm.dialog?.kind).toBe("addNode");
        expect(within(screen.getByRole("dialog")).getByText("Add node")).toBeTruthy();

        const treeEvent = pressOnTree("ArrowDown");
        expect(treeEvent.defaultPrevented).toBe(false);
        expect(presenter().vm.selectedId).toBe("contact");

        const saveEvent = pressSave();
        expect(saveEvent.defaultPrevented).toBe(true);
        expect(updateMenu).not.toHaveBeenCalled();
    });

    it("loads again when the menuId changes, with the selection reset", async () => {
        const { presenter, getMenu, rerender } = await renderView();

        pressOnTree("ArrowDown");
        expect(presenter().vm.selectedId).toBe("contact");

        rerender({ menuId: "main-de", revision: null });
        await waitFor(() => expect(getMenu).toHaveBeenLastCalledWith("main-de", "latest"));
        await waitFor(() => expect(presenter().vm.selectedId).toBe("produkte"));
        expect(screen.getByRole("heading", { level: 5 }).textContent).toBe("Hauptmenü");
    });

    it("shows the route's menu when an older route's load ends last", async () => {
        const { getMenu, rerender } = await renderView();
        const reads = new Map<string, (details: MenuDetails) => void>();
        const original = getMenu.getMockImplementation();
        if (!original) {
            throw new Error("The getMenu mock has no implementation.");
        }
        getMenu.mockImplementation(
            (menuId: string) =>
                new Promise(resolve => {
                    reads.set(menuId, details => resolve(Result.ok(details)));
                })
        );

        rerender({ menuId: "main-de", revision: null });
        await waitFor(() => expect(reads.has("main-de")).toBe(true));
        rerender({ menuId: "main", revision: null });
        await waitFor(() => expect(reads.has("main")).toBe(true));

        getMenu.mockImplementation(original);
        act(() => {
            reads.get("main")?.(createDetails("main", "en-US", createTree()));
        });
        await screen.findByRole("heading", { level: 5 });
        act(() => {
            reads.get("main-de")?.(
                createDetails("main-de", "de-DE", [node("produkte", "Produkte")])
            );
        });

        await waitFor(() =>
            expect(screen.getByRole("heading", { level: 5 }).textContent).not.toBe("Hauptmenü")
        );
        expect(screen.queryByText("Produkte")).toBeNull();
    });

    it("covers the editor with a loader while a save runs", async () => {
        const { presenter, updateMenu } = await renderView();
        const original = updateMenu.getMockImplementation();
        if (!original) {
            throw new Error("The updateMenu mock has no implementation.");
        }
        let finish: () => void = () => undefined;
        updateMenu.mockImplementationOnce(
            (input: UpdateMenuInput) =>
                new Promise(resolve => {
                    finish = () => resolve(original(input));
                })
        );
        makeDirty(presenter());

        fireEvent.click(saveButton());

        expect(await screen.findByText("Saving…")).toBeTruthy();
        await act(async () => {
            finish();
        });
        await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
    });

    it("makes the editor inert while a save runs, the overlay outside it", async () => {
        const { presenter, updateMenu } = await renderView();
        const original = updateMenu.getMockImplementation();
        if (!original) {
            throw new Error("The updateMenu mock has no implementation.");
        }
        let finish: () => void = () => undefined;
        updateMenu.mockImplementationOnce(
            (input: UpdateMenuInput) =>
                new Promise(resolve => {
                    finish = () => resolve(original(input));
                })
        );
        makeDirty(presenter());
        expect(saveButton().closest("[inert]")).toBeNull();

        fireEvent.click(saveButton());

        const overlay = await screen.findByText("Saving…");
        expect(saveButton().closest("[inert]")).not.toBeNull();
        expect(overlay.closest("[inert]")).toBeNull();
        await act(async () => {
            finish();
        });
        await waitFor(() => expect(saveButton().closest("[inert]")).toBeNull());
    });

    it("removes the loader after a failed save and keeps the editor editable", async () => {
        const { presenter, updateMenu } = await renderView();
        updateMenu.mockResolvedValueOnce(
            Result.fail(new DomainError({ code: "Test/Menu/Failed", message: "Save failed." }))
        );
        makeDirty(presenter());

        fireEvent.click(saveButton());

        await waitFor(() => expect(updateMenu).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
        expect(presenter().vm.saving).toBe(false);
        expect(saveButton().disabled).toBe(false);
    });

    it("covers the editor with a publishing loader while a publish runs", async () => {
        const { presenter, publishMenu } = await renderView();
        let finish: () => void = () => undefined;
        publishMenu.mockImplementationOnce(
            () =>
                new Promise(resolve => {
                    finish = () =>
                        resolve(
                            Result.fail(
                                new DomainError({ code: "Test/Menu/Failed", message: "Nope." })
                            )
                        );
                })
        );

        act(() => {
            void presenter().publish();
        });

        expect(await screen.findByText("Publishing…")).toBeTruthy();
        await act(async () => {
            finish();
        });
        await waitFor(() => expect(screen.queryByText("Publishing…")).toBeNull());
    });

    it("asks before switching the language while dirty; Stay keeps the route", async () => {
        const { presenter, router } = await renderView();

        expect(router.guards).toHaveLength(0);
        makeDirty(presenter());
        expect(router.guards).toHaveLength(1);

        await pickLanguage("Deutsch (de-DE) · copy");
        expect(router.goToRoute).toHaveBeenCalledWith(Routes.Editor, { menuId: "main-de" });
        expect(screen.getByText("Leave without saving?")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Stay" }));
        expect(screen.queryByText("Leave without saving?")).toBeNull();
        expect(router.navigations).toEqual([]);
    });

    it("opens the latest revision of a refused publish with its errors and focuses the first", async () => {
        const revisions = [revisionItem(2, "draft"), revisionItem(1, "unpublished")];
        const { presenter, publishMenu, router, rerender } = await renderView({
            revision: "main#0001",
            revisions
        });
        publishMenu.mockResolvedValue(Result.fail(contactTitleError()));

        await act(async () => {
            await presenter().revisions.show();
            await presenter().publishRevision("main#0002", 2);
            await presenter().confirmRevisionWrite();
        });
        expect(
            await screen.findByText(
                "Validation failed. Revision 2 has errors, so it can't be published. Open it to see them."
            )
        ).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Open revision 2" }));

        expect(router.goToRoute).toHaveBeenCalledWith(Routes.Editor, { menuId: "main" });

        rerender({ menuId: "main", revision: null });
        await waitFor(() => expect(presenter().vm.viewingRevision).toBeNull());
        await waitFor(() => expect(presenter().vm.loading).toBe(false));

        expect(presenter().vm.selectedId).toBe("contact");
        expect(await screen.findAllByText("Enter a title.")).not.toHaveLength(0);
        await waitFor(() => expect(document.activeElement).toBe(contactTitleInput()));
    });

    it("opens the older revision of a refused rollback with its errors and keeps the focus", async () => {
        const revisions = [revisionItem(2, "published"), revisionItem(1, "unpublished")];
        const { presenter, publishMenu, router, rerender } = await renderView({
            published: true,
            revisions
        });
        publishMenu.mockResolvedValue(Result.fail(contactTitleError()));

        await act(async () => {
            await presenter().revisions.show();
            await presenter().publishRevision("main#0001", 1);
            await presenter().confirmRevisionWrite();
        });
        expect(
            await screen.findByText(
                "Validation failed. Revision 1 has errors, so it can't be rolled back to. Open it to see them."
            )
        ).toBeTruthy();
        fireEvent.click(screen.getByRole("button", { name: "Open revision 1" }));

        expect(router.goToRoute).toHaveBeenCalledWith(Routes.Editor, {
            menuId: "main",
            revision: "main#0001"
        });

        rerender({ menuId: "main", revision: "main#0001" });
        await waitFor(() => expect(presenter().vm.viewingRevision?.id).toBe("main#0001"));
        await waitFor(() => expect(presenter().vm.loading).toBe(false));

        expect(presenter().vm.readOnly).toBe(true);
        expect(presenter().vm.selectedId).toBe("contact");
        expect(await screen.findAllByText("Enter a title.")).not.toHaveLength(0);
        const titleInput = contactTitleInput();
        expect(titleInput).toBeDefined();
        expect(document.activeElement).not.toBe(titleInput);
    });

    it("asks before opening a revision from the drawer while dirty; Stay keeps the route", async () => {
        const revisions: MenuRevisionItem[] = [2, 1].map(version => ({
            id: `main#${String(version).padStart(4, "0")}`,
            version,
            status: "draft",
            savedOn: "2026-12-04T10:00:00.000Z",
            savedBy: null,
            bySync: false
        }));
        const { presenter, router } = await renderView({ revisions });

        makeDirty(presenter());
        fireEvent.click(screen.getByRole("button", { name: "Revisions" }));
        await screen.findByText("Revision 1");
        const triggers = screen.getAllByRole("button", { name: "Revision actions" });
        fireEvent.keyDown(triggers[1], { key: "Enter" });
        const open = (await screen.findAllByRole("menuitem")).find(
            element => element.textContent === "Open"
        );
        if (!open) {
            throw new Error("Expected the Open menu item.");
        }
        fireEvent.click(within(open).getByText("Open"));

        expect(router.goToRoute).toHaveBeenCalledWith(Routes.Editor, {
            menuId: "main",
            revision: "main#0001"
        });
        expect(await screen.findByText("Leave without saving?")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Stay", hidden: true }));
        expect(screen.queryByText("Leave without saving?")).toBeNull();
        expect(router.navigations).toEqual([]);
        expect(presenter().vm.dirty).toBe(true);
    });

    it("switches the language without asking while clean", async () => {
        const { router } = await renderView();

        await pickLanguage("Deutsch (de-DE) · copy");
        expect(screen.queryByText("Leave without saving?")).toBeNull();
        expect(router.navigations).toEqual([
            { route: Routes.Editor, params: { menuId: "main-de" } }
        ]);
    });
    it("opens the menu settings drawer from the toolbar, after Revisions", async () => {
        const { loadMenuSettings } = await renderView();

        const revisions = screen.getByRole("button", { name: "Revisions" });
        const settings = screen.getByRole("button", { name: "Menu settings" });
        expect(
            revisions.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING
        ).not.toBe(0);
        expect(loadMenuSettings).not.toHaveBeenCalled();

        fireEvent.click(settings);

        const drawer = await screen.findByRole("dialog");
        expect(within(drawer).getByText("Menu settings")).toBeTruthy();
        expect(within(drawer).getByRole("tab", { name: "General" })).toBeTruthy();
        expect(loadMenuSettings).toHaveBeenCalledTimes(1);
    });

    it("opens the language copies drawer from the toolbar, after Menu settings", async () => {
        await renderView();

        const settings = screen.getByRole("button", { name: "Menu settings" });
        const copies = screen.getByRole<HTMLButtonElement>("button", { name: "Language copies" });
        expect(
            settings.compareDocumentPosition(copies) & Node.DOCUMENT_POSITION_FOLLOWING
        ).not.toBe(0);

        fireEvent.click(copies);

        const drawer = await screen.findByRole("dialog");
        expect(await within(drawer).findByText("English (US) · original")).toBeTruthy();
        expect(within(drawer).getByText("Deutsch")).toBeTruthy();
    });

    it("disables Language copies with the reason while the group is being duplicated", async () => {
        await renderView({ duplicating: true });

        const copies = screen.getByRole<HTMLButtonElement>("button", { name: "Language copies" });
        expect(copies.disabled).toBe(true);
        expect(describedReason(copies)).toBe("This menu is still being duplicated.");
        fireEvent.click(copies);
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("asks before opening a copy from the language copies drawer while dirty; Stay keeps the route", async () => {
        const { presenter, router } = await renderView();

        makeDirty(presenter());
        fireEvent.click(screen.getByRole("button", { name: "Language copies" }));
        const drawer = await screen.findByRole("dialog");
        fireEvent.click(await within(drawer).findByRole("button", { name: "Open" }));

        expect(router.goToRoute).toHaveBeenCalledWith(Routes.Editor, { menuId: "main-de" });
        expect(await screen.findByText("Leave without saving?")).toBeTruthy();

        fireEvent.click(screen.getByRole("button", { name: "Stay", hidden: true }));
        expect(screen.queryByText("Leave without saving?")).toBeNull();
        expect(router.navigations).toEqual([]);
        expect(presenter().vm.dirty).toBe(true);
    });

    it("shows the error count tag on Menu settings while the title has a save issue", async () => {
        const { presenter, updateMenu } = await renderView();
        expect(screen.queryByText("1 error")).toBeNull();
        updateMenu.mockResolvedValueOnce(
            Result.fail(
                new DomainError({
                    code: "NavigationMenus/Menu/ValidationError",
                    message: "Validation failed.",
                    data: { issues: [{ path: "title", code: "required", message: "Required." }] }
                })
            )
        );
        makeDirty(presenter());

        await act(async () => {
            await presenter().save();
        });

        expect(screen.getByText("1 error")).toBeTruthy();
    });

    it("counts the title and each setting with a save issue in the toolbar tag", async () => {
        const { presenter, updateMenu } = await renderView();
        updateMenu.mockResolvedValueOnce(
            Result.fail(
                new DomainError({
                    code: "NavigationMenus/Menu/ValidationError",
                    message: "Validation failed.",
                    data: {
                        issues: [
                            { path: "title", code: "required", message: "Required." },
                            { path: "settings.baseUrl", code: "invalid", message: "Invalid." }
                        ]
                    }
                })
            )
        );
        makeDirty(presenter());

        await act(async () => {
            await presenter().save();
        });

        expect(screen.getByText("2 errors")).toBeTruthy();
    });

    it("opens the drawer once after the first load and drops drawer from the route", async () => {
        const { presenter, router, loadMenuSettings, rerender } = await renderView({
            drawer: "settings"
        });

        await waitFor(() => expect(presenter().menuSettings.vm.open).toBe(true));
        expect(await screen.findByRole("dialog")).toBeTruthy();
        expect(router.replaceRouteParams).toHaveBeenCalledTimes(1);
        expect(router.replacedParams).toEqual([{ menuId: "main" }]);
        expect(loadMenuSettings).toHaveBeenCalledTimes(1);

        // The route without `drawer` keeps the same editor; a reload does not open it again.
        act(() => {
            presenter().menuSettings.close();
        });
        rerender({ menuId: "main", revision: null, drawer: null });
        await act(async () => {
            await presenter().reload();
        });

        expect(presenter().menuSettings.vm.open).toBe(false);
        expect(router.replaceRouteParams).toHaveBeenCalledTimes(1);
        expect(loadMenuSettings).toHaveBeenCalledTimes(1);
    });

    describe("the copy editor", () => {
        const syncNowButton = (): HTMLButtonElement =>
            screen.getByRole<HTMLButtonElement>("button", { name: "Sync now" });

        it("shows the sync controls and the progress strip in a copy", async () => {
            await renderView({ menuId: "main-de" });

            expect(syncNowButton().disabled).toBe(false);
            expect(screen.getByText("Changed by sync")).toBeTruthy();
            expect(screen.getByRole("button", { name: "Next flagged" })).toBeTruthy();
            expect(screen.getByText(/nodes translated/)).toBeTruthy();
        });

        it("shows neither in an original's editor", async () => {
            await renderView();

            expect(screen.queryByRole("button", { name: "Sync now" })).toBeNull();
            expect(screen.queryByRole("button", { name: "Next flagged" })).toBeNull();
            expect(screen.queryByText(/nodes translated/)).toBeNull();
        });

        it("shows neither, nor the filter bar, in a revision view of a copy", async () => {
            const { presenter } = await renderView({
                menuId: "main-de",
                revision: "main-de#0001"
            });

            expect(presenter().vm.viewingRevision).not.toBeNull();
            expect(screen.queryByText("Flagged")).toBeNull();
            expect(screen.queryByText("Changed by sync")).toBeNull();
            expect(screen.queryByRole("button", { name: "Sync now" })).toBeNull();
            expect(screen.queryByRole("button", { name: "Next flagged" })).toBeNull();
            expect(screen.queryByText(/nodes translated/)).toBeNull();
        });

        it("shows the strip and disabled controls in a read-only copy", async () => {
            await renderView({ menuId: "main-de", canEdit: false });

            expect(screen.getByText(/nodes translated/)).toBeTruthy();
            expect(syncNowButton().disabled).toBe(true);
            expect(describedReason(syncNowButton())).toBeTruthy();
        });
    });

    describe("detach", () => {
        const openCopyActions = async (): Promise<HTMLElement> => {
            const trigger = screen.getByRole("button", { name: "Copy actions" });
            fireEvent.keyDown(trigger, { key: "Enter" });
            await screen.findByRole("menu");
            return screen.getByRole("menuitem", { name: "Detach" });
        };

        it("detaches the open copy from the toolbar, toasts and reloads it as an original", async () => {
            const { presenter, detachMenuCopy, getMenu } = await renderView({ menuId: "main-de" });
            expect(presenter().vm.isCopy).toBe(true);
            const reads = getMenu.mock.calls.length;

            const item = await openCopyActions();
            fireEvent.click(within(item).getByText("Detach"));
            const title = await screen.findByText("Detach Deutsch copy?");
            const dialog = closestOf(title, "[role=dialog]");
            fireEvent.change(within(dialog).getByRole("textbox", { name: /New identifier/ }), {
                target: { value: "main-de" }
            });
            await waitFor(() =>
                expect(
                    within(dialog).getByRole<HTMLButtonElement>("button", { name: "Detach" })
                        .disabled
                ).toBe(false)
            );
            fireEvent.click(within(dialog).getByRole("button", { name: "Detach" }));

            await waitFor(() => expect(detachMenuCopy).toHaveBeenCalledWith("main-de", "main-de"));
            expect(
                await screen.findByText("Hauptmenü (Deutsch) is now its own menu.")
            ).toBeTruthy();
            await waitFor(() => expect(getMenu.mock.calls.length).toBe(reads + 1));
            await waitFor(() => expect(presenter().vm.isCopy).toBe(false));
            expect(screen.queryByRole("button", { name: "Copy actions" })).toBeNull();
        });

        it("has no copy actions in an original's toolbar", async () => {
            await renderView();

            expect(screen.queryByRole("button", { name: "Copy actions" })).toBeNull();
            expect(screen.getByRole("button", { name: "Menu actions" })).toBeTruthy();
        });

        it("disables Detach with its reason while the copy has unsaved changes", async () => {
            const { presenter } = await renderView({ menuId: "main-de" });
            act(() => {
                presenter().updateNode("produkte", { title: "Produkte neu" });
            });

            const item = await openCopyActions();

            expect(item.getAttribute("aria-disabled")).toBe("true");
            expect(describedReason(item)).toBe("Save or discard your changes first.");
        });

        it("disables Detach with the list's reason without canEdit", async () => {
            await renderView({ menuId: "main-de", canEdit: false });

            const item = await openCopyActions();

            expect(item.getAttribute("aria-disabled")).toBe("true");
            expect(describedReason(item)).toBe("You are not allowed to edit menus.");
        });

        it("reloads as an original when the open copy is detached from the drawer", async () => {
            const { presenter, detachMenuCopy } = await renderView({ menuId: "main-de" });

            fireEvent.click(screen.getByRole("button", { name: "Language copies" }));
            const trigger = await screen.findByRole("button", { name: "Deutsch copy actions" });
            fireEvent.keyDown(trigger, { key: "Enter" });
            await screen.findByRole("menu");
            const item = screen.getByRole("menuitem", { name: "Detach" });
            fireEvent.click(within(item).getByText("Detach"));
            const title = await screen.findByText("Detach Deutsch copy?");
            const dialog = closestOf(title, "[role=dialog]");
            fireEvent.change(within(dialog).getByRole("textbox", { name: /New identifier/ }), {
                target: { value: "main-de" }
            });
            await waitFor(() =>
                expect(
                    within(dialog).getByRole<HTMLButtonElement>("button", { name: "Detach" })
                        .disabled
                ).toBe(false)
            );
            fireEvent.click(within(dialog).getByRole("button", { name: "Detach" }));

            await waitFor(() => expect(detachMenuCopy).toHaveBeenCalledWith("main-de", "main-de"));
            await waitFor(() => expect(presenter().vm.isCopy).toBe(false));
        });
    });

    describe("menu actions", () => {
        const openActions = async (label: string): Promise<string[]> => {
            const trigger = screen.getByRole("button", { name: label });
            fireEvent.keyDown(trigger, { key: "Enter" });
            await screen.findByRole("menu");
            return screen.getAllByRole("menuitem").map(item => item.textContent ?? "");
        };

        const clickItem = (name: string): HTMLElement => {
            const item = screen.getByRole("menuitem", { name });
            fireEvent.click(within(item).getByText(name));
            return item;
        };

        const dialogOf = (title: HTMLElement): HTMLElement => closestOf(title, "[role=dialog]");

        it("offers Duplicate and Delete on an original as Menu actions", async () => {
            await renderView();

            const items = await openActions("Menu actions");

            expect(items).toEqual(["Duplicate as new menu", "Delete menu"]);
        });

        it("offers Detach first on a copy as Copy actions", async () => {
            await renderView({ menuId: "main-de" });

            expect(screen.queryByRole("button", { name: "Menu actions" })).toBeNull();
            const items = await openActions("Copy actions");

            expect(items).toEqual(["Detach", "Duplicate as new menu", "Delete menu"]);
        });

        it("shows Duplicate and Delete disabled with the reason in a revision view", async () => {
            await renderView({ revision: "main#0001" });

            const items = await openActions("Menu actions");

            expect(items).toEqual(["Duplicate as new menu", "Delete menu"]);
            for (const name of ["Duplicate as new menu", "Delete menu"]) {
                const item = screen.getByRole("menuitem", { name });
                expect(item.getAttribute("aria-disabled")).toBe("true");
                expect(describedReason(item)).toBe("Open the latest revision to use this.");
            }
        });

        it("shows Detach, Duplicate and Delete disabled in a revision view of a copy", async () => {
            await renderView({ menuId: "main-de", revision: "main-de#0001" });

            const items = await openActions("Copy actions");

            expect(items).toEqual(["Detach", "Duplicate as new menu", "Delete menu"]);
            for (const name of ["Detach", "Duplicate as new menu", "Delete menu"]) {
                const item = screen.getByRole("menuitem", { name });
                expect(item.getAttribute("aria-disabled")).toBe("true");
                expect(describedReason(item)).toBe("Open the latest revision to use this.");
            }
        });

        it("opens the duplicate dialog from Duplicate as new menu", async () => {
            await renderView();

            await openActions("Menu actions");
            clickItem("Duplicate as new menu");

            const dialog = await screen.findByRole("dialog");
            expect(within(dialog).getByRole("button", { name: "Duplicate" })).toBeTruthy();
        });

        it("disables Duplicate and Delete with the reason while there are unsaved changes", async () => {
            const { presenter } = await renderView();
            makeDirty(presenter());

            await openActions("Menu actions");
            const duplicate = screen.getByRole("menuitem", { name: "Duplicate as new menu" });
            const remove = screen.getByRole("menuitem", { name: "Delete menu" });

            expect(duplicate.getAttribute("aria-disabled")).toBe("true");
            expect(describedReason(duplicate)).toBe("Save or discard your changes first.");
            expect(remove.getAttribute("aria-disabled")).toBe("true");
            expect(describedReason(remove)).toBe("Save or discard your changes first.");
        });

        it("disables Delete with the reason without the delete permission", async () => {
            await renderView({ canDelete: false });

            await openActions("Menu actions");
            const remove = screen.getByRole("menuitem", { name: "Delete menu" });

            expect(remove.getAttribute("aria-disabled")).toBe("true");
            expect(describedReason(remove)).toBe("You are not allowed to delete menus.");
        });

        it("deletes the open copy after the confirm and goes to the list without a leave prompt", async () => {
            const { router, deleteMenu } = await renderView({ menuId: "main-de" });

            await openActions("Copy actions");
            clickItem("Delete menu");
            const title = await screen.findByText("Delete Hauptmenü (Deutsch)?");
            // Delete is off while dirty, so no leave guard is registered to block the route.
            expect(router.guards).toHaveLength(0);
            fireEvent.click(within(dialogOf(title)).getByRole("button", { name: "Delete menu" }));

            await waitFor(() => expect(deleteMenu).toHaveBeenCalledWith("main-de"));
            await waitFor(() => expect(router.navigations).toHaveLength(1));
            expect(router.navigations[0].route).toBe(Routes.List);
            expect(router.guards).toHaveLength(0);
            expect(screen.queryByRole("alertdialog")).toBeNull();
        });

        it("blocks the delete of an original with copies until each copy is deleted", async () => {
            const { router, deleteMenu } = await renderView();

            await openActions("Menu actions");
            clickItem("Delete menu");
            const title = await screen.findByText("Main menu can't be deleted yet");
            const blocked = dialogOf(title);
            expect(within(blocked).getByText("Deutsch")).toBeTruthy();
            fireEvent.click(within(blocked).getByRole("button", { name: "Delete" }));

            const copyTitle = await screen.findByText("Delete Hauptmenü (Deutsch)?");
            fireEvent.click(
                within(dialogOf(copyTitle)).getByRole("button", { name: "Delete menu" })
            );
            await waitFor(() => expect(deleteMenu).toHaveBeenCalledWith("main-de"));
            const emptyTitle = await screen.findByText("Main menu has no copies left");
            expect(router.navigations).toHaveLength(0);

            fireEvent.click(
                within(dialogOf(emptyTitle)).getByRole("button", { name: "Delete menu" })
            );
            const rootTitle = await screen.findByText("Delete Main menu?");
            fireEvent.click(
                within(dialogOf(rootTitle)).getByRole("button", { name: "Delete menu" })
            );

            await waitFor(() => expect(deleteMenu).toHaveBeenCalledWith("main"));
            await waitFor(() => expect(router.navigations).toHaveLength(1));
            expect(router.navigations[0].route).toBe(Routes.List);
        });

        it("detaches a copy from the blocked dialog and drops it from the list", async () => {
            const { detachMenuCopy, router } = await renderView();

            await openActions("Menu actions");
            clickItem("Delete menu");
            const title = await screen.findByText("Main menu can't be deleted yet");
            fireEvent.click(within(dialogOf(title)).getByRole("button", { name: "Detach" }));

            const detachTitle = await screen.findByText("Detach Deutsch copy?");
            const detach = dialogOf(detachTitle);
            fireEvent.change(within(detach).getByRole("textbox", { name: /New identifier/ }), {
                target: { value: "main-de" }
            });
            await waitFor(() =>
                expect(
                    within(detach).getByRole<HTMLButtonElement>("button", { name: "Detach" })
                        .disabled
                ).toBe(false)
            );
            fireEvent.click(within(detach).getByRole("button", { name: "Detach" }));

            await waitFor(() => expect(detachMenuCopy).toHaveBeenCalledWith("main-de", "main-de"));
            expect(await screen.findByText("Main menu has no copies left")).toBeTruthy();
            expect(router.navigations).toHaveLength(0);
        });
    });

    it("does not open the drawer without the route param", async () => {
        const { presenter, router } = await renderView();

        expect(presenter().menuSettings.vm.open).toBe(false);
        expect(router.replaceRouteParams).not.toHaveBeenCalled();
    });
});
