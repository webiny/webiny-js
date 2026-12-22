// @vitest-environment jsdom
import React, { useEffect, useState } from "react";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { act } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { DiContainerProvider } from "@webiny/app";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { DefaultRuntimeConfig } from "@webiny/app/features/runtimeConfig/index.js";
import { RuntimeConfigFeature } from "@webiny/app/features/runtimeConfig/index.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeDataFormProps } from "~/admin/config/NodeDataFormProps.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import type { ListPreviewNode } from "~/admin/domain/ListNodePreview.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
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
import type { GatewayValidationIssue } from "~/admin/presentation/MenuEditor/ValidationIssues.js";
import { ExternalNodeForm } from "~/admin/nodeTypes/ExternalNodeForm.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerLanguageCopiesFakes } from "~/admin/testing/registerLanguageCopiesFakes.js";
import { registerCopyEditorFakes } from "~/admin/testing/registerCopyEditorFakes.js";
import { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/DuplicateMenuPresenter.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/LanguageCopiesPresenter.js";
import { MenuEditorPresenter as Abstraction } from "~/admin/presentation/MenuEditor/abstractions.js";
import { MAX_LIST_NODES } from "~/shared/menuTree.js";
import { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/MenuEditorPresenter.js";
import { BuildStatusPresenter } from "~/admin/presentation/MenuEditor/BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "~/admin/presentation/MenuEditor/Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "~/admin/presentation/MenuEditor/GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "~/admin/presentation/MenuEditor/NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/MenuSettingsPresenter.js";
import { NodeFormPanel } from "./NodeFormPanel.js";
import { NodeTreePanel } from "./NodeTreePanel.js";
import { PendingRevisionIssuesFeature } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/feature.js";
import { PendingRevisionIssues } from "~/admin/presentation/MenuEditor/PendingRevisionIssues/abstractions.js";

// No SVG transform in the test runner.
vi.mock("@webiny/icons/category.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/add.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_horiz.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/visibility.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/refresh.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/visibility_off.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/drag_indicator.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_up.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/arrow_upward.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/arrow_downward.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/close.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/content_copy.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/content_paste.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/info.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/warning_amber.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/check_circle.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_left.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/schedule.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/language.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/search.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/error_outline.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_vert.svg", () => ({ ReactComponent: () => null }));

interface ISetupOptions {
    canEdit?: boolean;
    /** Opens this older revision (the latest is "main#0002"). */
    revision?: string;
    /** The menu's group is being duplicated. */
    duplicating?: boolean;
    nodeFields?: NodeFieldsData;
    /** The menu is a copy of "main" (its record has a source). */
    copy?: boolean;
    /** Every sent list node previews with these rows; without it the preview answers nothing. */
    previewRows?: ListPreviewNode[];
    /** Preview issues by node id; a node with issues previews no rows. */
    previewIssues?: Record<string, ListNodePreviewIssue[]>;
    /** The latest build's node issues. */
    buildNodeIssues?: Record<string, MenuNodeIssue[]>;
    /** The loaded revision is the published one. */
    published?: boolean;
    /** Replaces fields of the "news" list node. */
    news?: Partial<EditorNode>;
    /** Replaces fields of the "contact" node. */
    contact?: Partial<EditorNode>;
    /** The original's published tree, as the copy editor reads it. */
    original?: EditorNode[];
    /** Root nodes after the fixture's. */
    extraNodes?: EditorNode[];
    /** Issues kept for the loaded revision, as a refused publish from another revision keeps them. */
    keptIssues?: GatewayValidationIssue[];
}

/** A mocked use case `execute`. */
type UseCaseMock = ReturnType<typeof vi.fn>;

interface ISetupResult {
    presenter: Abstraction.Interface;
    updateMenu: UseCaseMock;
    unpublishMenu: UseCaseMock;
    previewListNodes: UseCaseMock;
}

const node = (
    id: string,
    title: string,
    children: EditorNode[] = [],
    extra: Partial<EditorNode> = {}
): EditorNode => ({
    id,
    type: "group",
    title,
    data: {},
    extensions: {},
    children,
    ...extra
});

/**
 * About(Company(PLC partners)), Shop (a type without registration), Legacy (unknown), Contact,
 * two list nodes (Products is from the original), Pricing (a link with an inherited title).
 */
const createTree = (
    news: Partial<EditorNode> = {},
    contact: Partial<EditorNode> = {}
): EditorNode[] => [
    node("about", "About", [
        node("company", "Company", [
            node("plc", "PLC partners", [], {
                type: "external",
                data: { url: "https://partners.example.com" }
            })
        ])
    ]),
    node("shop", "", [], { type: "testPage", data: { pageId: "p1" } }),
    node("legacy", "Legacy", [node("old", "Old")], { type: "removedType" }),
    node("contact", "Contact", [], {
        type: "external",
        data: { url: "https://example.com" },
        ...contact
    }),
    node("products", "Products", [], { type: "testList", sourceNodeId: "src-products" }),
    node("news", "News", [], { type: "testList", ...news }),
    node("pricing", "", [], { type: "testLink", data: { target: "t1" } })
];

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
        type: "external",
        label: "External link",
        group: "Basic",
        languageAware: false,
        expands: false,
        overridableSettings: []
    },
    {
        type: "testPage",
        label: "Test page",
        group: "Website Builder",
        languageAware: false,
        expands: false,
        overridableSettings: []
    },
    {
        type: "testList",
        label: "Test list",
        group: null,
        languageAware: true,
        expands: true,
        overridableSettings: []
    },
    {
        type: "testConditions",
        label: "Test conditions",
        group: null,
        languageAware: false,
        expands: false,
        overridableSettings: []
    },
    {
        type: "testLink",
        label: "Test link",
        group: null,
        languageAware: false,
        expands: false,
        overridableSettings: []
    }
];

/** A data form with local state (two nodes of one type must not share it); lists its errors. */
const TestListForm = (props: NodeDataFormProps) => {
    const [draft, setDraft] = useState("");
    return (
        <>
            <button type={"button"} role={"combobox"} aria-label={"Model"} />
            <label>
                {"Draft"}
                <input
                    value={draft}
                    disabled={props.readOnly}
                    onChange={event => setDraft(event.target.value)}
                />
            </label>
            {Object.entries(props.errors).map(([key, message]) => (
                <span key={key}>{`${key}: ${message}`}</span>
            ))}
        </>
    );
};

/**
 * A lead form: writes `source` through the same `onChange` as the data form; its field is marked
 * for the focus after a rejected save, as the CMS model select is.
 */
const TestListLeadForm = (props: NodeDataFormProps) => {
    const source = typeof props.data.source === "string" ? props.data.source : "";
    return (
        <div data-node-field={"source"}>
            <label>
                {"Lead"}
                <input
                    value={source}
                    disabled={props.readOnly || props.data.locked === true}
                    onChange={event =>
                        props.onChange({ ...props.data, source: event.target.value })
                    }
                />
            </label>
            <div data-node-field={"where"}>
                <label>
                    {"Condition"}
                    <input readOnly={true} disabled={props.data.locked === true} value={""} />
                </label>
            </div>
        </div>
    );
};

/** The loads the next mounted `TestConditionsForm` waits for; none: loaded at once. */
interface IConditionsLoads {
    /** After it the rows render, still disabled (the fields are described). */
    describe: Promise<void>;
    /** After it the rows are enabled (the folders are loaded). */
    folders: Promise<void>;
}

let conditionsLoads: IConditionsLoads | null = null;

interface IDeferredLoad {
    promise: Promise<void>;
    resolve(): void;
}

const deferred = (): IDeferredLoad => {
    let resolve = (): void => undefined;
    const promise = new Promise<void>(done => {
        resolve = done;
    });
    return { promise, resolve };
};

type ConditionsStage = "loading" | "described" | "ready";

/**
 * Two condition rows in the `where` wrapper, the second waiting for its value: once its loads
 * settle it keeps `where` as unfinished, marks the second row's value, and shows what the editor
 * handed back, as the list forms do.
 */
const TestConditionsForm = (props: NodeDataFormProps) => {
    const { onKeep } = props;
    const [stage, setStage] = useState<ConditionsStage>(conditionsLoads ? "loading" : "ready");
    useEffect(() => {
        const loads = conditionsLoads;
        if (!loads) {
            return;
        }
        void loads.describe.then(() => setStage("described"));
        void Promise.all([loads.describe, loads.folders]).then(() => setStage("ready"));
    }, []);
    useEffect(() => {
        if (stage === "ready") {
            onKeep({ unfinished: ["where"], state: "second row" });
        }
    }, [onKeep, stage]);
    const disabled = stage !== "ready";
    return (
        <div>
            <span>{`Kept: ${String(props.kept)}`}</span>
            <span>{`Show unfinished: ${String(props.showUnfinished)}`}</span>
            <span>{`Save attempt ${props.saveAttempt}`}</span>
            {stage === "loading" ? null : (
                <div data-node-field={"where"}>
                    <div role={"group"} aria-label={"Condition 1"}>
                        <label>
                            {"Field"}
                            <input readOnly={true} disabled={disabled} value={"title"} />
                        </label>
                        <div>
                            <label>
                                {"Value"}
                                <input readOnly={true} disabled={disabled} value={"A"} />
                            </label>
                        </div>
                    </div>
                    <div role={"group"} aria-label={"Condition 2"}>
                        <label>
                            {"Field"}
                            <input readOnly={true} disabled={disabled} value={"price"} />
                        </label>
                        <div data-row-error={""}>
                            <label>
                                {"Value"}
                                <input readOnly={true} disabled={disabled} value={""} />
                            </label>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

/** The props of every render of `TestLinkForm`, oldest first. */
const linkFormRenders: NodeDataFormProps[] = [];

/**
 * A link form that reports its picked target's title from an effect that lists the callback, as
 * the CMS model select does.
 */
const TestLinkForm = (props: NodeDataFormProps) => {
    linkFormRenders.push(props);
    const { onTargetTitle, onChange, data } = props;
    useEffect(() => {
        onTargetTitle("Pricing plans");
    }, [onTargetTitle]);
    // Reports its data back on every change, as a form that normalises its data does.
    useEffect(() => {
        onChange({ ...data });
    }, [data, onChange]);
    return <span>{"Link form"}</span>;
};

const CONFIGS: NodeTypeConfig[] = [
    { type: "group", linkless: true },
    {
        type: "external",
        form: ExternalNodeForm,
        pickText: "Pick a page",
        defaultData: () => ({ url: "" })
    },
    {
        type: "testList",
        form: TestListForm,
        leadForm: TestListLeadForm,
        pickText: "Pick an entry",
        placementLabel: "Show pages",
        titleDescription: () => "Shown only when pages appear as children.",
        itemNoun: "pages"
    },
    { type: "testConditions", form: TestConditionsForm },
    {
        type: "testLink",
        form: TestLinkForm,
        titleFallbackTag: "Uses page title",
        titleDescription: item =>
            item.title
                ? undefined
                : "Empty, so it shows the page's title. Type to use a different one in this menu."
    }
];

const NO_FIELDS: NodeFieldsData = { fields: [], layout: [] };

const ONE_FIELD: NodeFieldsData = {
    fields: [
        {
            fieldId: "badge",
            type: "text",
            label: "Badge",
            translatable: false,
            required: false
        }
    ],
    layout: [["badge"]]
};

const createDetails = (tree: EditorNode[], copy: boolean, published: boolean): MenuDetails => ({
    menu: {
        id: "main#0002",
        menuId: "main",
        version: 2,
        status: "draft",
        locked: false,
        title: "Main menu",
        language: "en-US",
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
        menuId: "main",
        groupId: "group-main",
        source: copy ? "main" : null,
        syncMode: null
    },
    publishedRevisionId: published ? "main#0002" : null,
    token: {
        systemStamp: null,
        savedOn: "2026-12-04T10:00:00.000Z",
        latestRevisionId: "main#0002",
        publishedRevisionId: published ? "main#0002" : null
    }
});

const BUILD: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [{ menuId: "main", language: "en-US", builtAt: null, error: null }],
    nodeIssues: {},
    targetTitles: {}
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
    conditionsLoads = null;
});

const createPresenter = async (options: ISetupOptions = {}): Promise<ISetupResult> => {
    const container = new Container();
    const tree = [...createTree(options.news, options.contact), ...(options.extraNodes ?? [])];
    const details = createDetails(tree, options.copy ?? false, options.published ?? false);
    if (options.duplicating) {
        details.group = { ...details.group, duplicating: true };
    }
    const canEdit = options.canEdit ?? true;
    const originalDetails = options.original
        ? { ...details, menu: { ...details.menu, tree: options.original } }
        : details;
    container.registerInstance(GetMenuUseCase, {
        execute: vi.fn(async (_menuId: string, revision: unknown) =>
            Result.ok(revision === "published" ? originalDetails : details)
        )
    } as unknown as GetMenuUseCase.Interface);
    container.registerInstance(ListNodeTypesUseCase, {
        execute: vi.fn(async () => Result.ok(NODE_TYPES))
    } as unknown as ListNodeTypesUseCase.Interface);
    container.registerInstance(ListNodeFieldsUseCase, {
        execute: vi.fn(async () => Result.ok(options.nodeFields ?? NO_FIELDS))
    } as unknown as ListNodeFieldsUseCase.Interface);
    container.registerInstance(GetMenuCopiesUseCase, {
        execute: vi.fn(async () => Result.ok({ rootMenuId: "main", copies: [] }))
    } as unknown as GetMenuCopiesUseCase.Interface);
    container.registerInstance(GetMenuBuildStatusUseCase, {
        execute: vi.fn(async () =>
            Result.ok({ ...BUILD, nodeIssues: options.buildNodeIssues ?? {} })
        )
    } as unknown as GetMenuBuildStatusUseCase.Interface);
    container.registerInstance(LoadMenuEditorUseCase, createLoadMenuEditorFake(container));
    container.registerInstance(ListLanguagesUseCase, {
        execute: vi.fn(async () => Result.ok([{ id: "1", code: "en-US", name: "English (US)" }]))
    } as unknown as ListLanguagesUseCase.Interface);
    const updateMenu = vi.fn();
    container.registerInstance(UpdateMenuUseCase, {
        execute: updateMenu
    } as unknown as UpdateMenuUseCase.Interface);
    container.registerInstance(PublishMenuUseCase, {
        execute: vi.fn()
    } as unknown as PublishMenuUseCase.Interface);
    const unpublishMenu = vi.fn();
    container.registerInstance(UnpublishMenuUseCase, {
        execute: unpublishMenu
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
    const { previewRows, previewIssues } = options;
    const previewListNodes = vi.fn(async (_menuId: string, nodes: EditorNode[]) =>
        Result.ok(
            previewRows || previewIssues
                ? nodes.map((item): ListNodePreview => {
                      const issues = previewIssues?.[item.id] ?? [];
                      return {
                          nodeId: item.id,
                          nodes: issues.length > 0 ? [] : (previewRows ?? []),
                          totalCount: null,
                          queryError: null,
                          issues
                      };
                  })
                : []
        )
    );
    container.registerInstance(PreviewListNodesUseCase, {
        execute: previewListNodes
    } as unknown as PreviewListNodesUseCase.Interface);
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
    container.registerInstance(FormModelFactory, createTestFormModelFactory());
    container.register(MenuBuildMessages).inSingletonScope();
    container.register(BuildStatusPresenter);
    container.register(RevisionsPresenter);
    container.register(GeneratedRowsPresenter);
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
    const presenter = container.resolve(Abstraction);
    presenter.setNodeTypeConfigs(CONFIGS);
    if (options.keptIssues) {
        const store = container.resolve(PendingRevisionIssues);
        store.put(details.menu.id, options.keptIssues);
    }
    await presenter.load({ menuId: "main", revision: options.revision ?? null });
    return { presenter, updateMenu, unpublishMenu, previewListNodes };
};

const renderPanels = async (options: ISetupOptions = {}): Promise<ISetupResult> => {
    const result = await createPresenter(options);
    // The custom fields form reads the admin's runtime config from the app container.
    const appContainer = new Container();
    const runtimeConfig = new DefaultRuntimeConfig({});
    RuntimeConfigFeature.register(appContainer, runtimeConfig);
    render(
        <DiContainerProvider container={appContainer}>
            <AdminUiProvider>
                <div data-testid={"tree"}>
                    <NodeTreePanel presenter={result.presenter} />
                </div>
                <div data-testid={"form"}>
                    <NodeFormPanel presenter={result.presenter} />
                </div>
            </AdminUiProvider>
        </DiContainerProvider>
    );
    return result;
};

const selectNode = (presenter: Abstraction.Interface, id: string): void => {
    act(() => {
        presenter.select(id);
    });
};

/** Queries inside the node form only (the tree panel has its own inputs). */
const form = () => within(screen.getByTestId("form"));

/** Clicks the one "Load preview" button: the widget's, or the form alert's while a rule is unconfirmed. */
const loadPreview = (): void => {
    fireEvent.click(form().getByRole("button", { name: "Load preview" }));
};

const formHeading = (): HTMLElement => form().getByRole("heading", { level: 4 });

const typeSelect = (): HTMLElement => form().getByRole("combobox", { name: /Node type/ });

const textInput = (name: RegExp): HTMLInputElement =>
    form().getByRole<HTMLInputElement>("textbox", { name });

/** `a` comes before `b` in the document. */
const isBefore = (a: HTMLElement, b: HTMLElement): boolean =>
    (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

const validationError = (issues: GatewayValidationIssue[]) =>
    new DomainError({
        code: "NavigationMenus/Menu/ValidationError",
        message: "Validation failed.",
        data: { issues }
    });

/** Edits Legacy, so there is something to save, and saves into a rejection with these issues. */
const saveRejected = async (
    presenter: Abstraction.Interface,
    updateMenu: UseCaseMock,
    issues: GatewayValidationIssue[]
): Promise<void> => {
    const error = validationError(issues);
    updateMenu.mockResolvedValueOnce(Result.fail(error));
    act(() => {
        presenter.updateNode("legacy", { title: "Legacy links" });
    });
    await act(async () => {
        await presenter.save();
    });
};

const CONTACT_URL_AND_TITLE: GatewayValidationIssue[] = [
    { path: "nodes.contact.title", nodeId: "contact", code: "required", message: "Enter a title." },
    { path: "nodes.contact.data.url", nodeId: "contact", code: "required", message: "Enter a URL." }
];

const pickType = async (label: string): Promise<void> => {
    act(() => {
        fireEvent.keyDown(typeSelect(), { key: "Enter" });
    });
    const option = await screen.findByRole("option", { name: label });
    act(() => {
        fireEvent.keyDown(option, { key: "Enter" });
    });
};

describe("NodeFormPanel", () => {
    it("shows the empty state without a selection", async () => {
        const { presenter } = await renderPanels();
        act(() => {
            presenter.select(null);
        });

        expect(form().getByText("Select a node to edit it.")).toBeTruthy();
        expect(form().queryByRole("heading", { level: 4 })).toBeNull();
    });

    it("shows the selected node's form with its breadcrumb and type tag", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "plc");

        expect(formHeading().textContent).toBe("PLC partners");
        expect(screen.getByText("About › Company")).toBeTruthy();
        expect(form().getAllByText("External link").length).toBeGreaterThan(0);
        expect(typeSelect().textContent).toContain("External link");
        expect(form().queryByRole("button", { name: "Reset" })).toBeNull();
        expect(textInput(/URL/).value).toBe("https://partners.example.com");
        expect(textInput(/Title/).value).toBe("PLC partners");
        expect(form().getByRole("switch", { name: /Open in new tab/ })).toBeTruthy();
        expect(
            form()
                .getByRole("switch", { name: /Visible/ })
                .getAttribute("aria-checked")
        ).toBe("true");
        expect(screen.queryByText("Node plc")).toBeNull();
        expect(form().getByRole("button", { name: "Add child" })).toBeTruthy();
        expect(form().getByRole("button", { name: "Node actions" })).toBeTruthy();
        expect(screen.queryByText("Custom fields")).toBeNull();
    });

    it("hides open-in for a linkless type", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "about");

        expect(form().queryByRole("switch", { name: /Open in new tab/ })).toBeNull();
        expect(form().getByRole("switch", { name: /Visible/ })).toBeTruthy();
    });

    it("marks the editor dirty and updates the tree row when the title changes", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "contact");

        fireEvent.change(textInput(/Title/), {
            target: { value: "Contact us" }
        });

        expect(presenter.vm.dirty).toBe(true);
        expect(formHeading().textContent).toBe("Contact us");
        expect(within(screen.getByTestId("tree")).getByText("Contact us")).toBeTruthy();
    });

    it("toggles visibility and open-in", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "contact");

        fireEvent.click(form().getByRole("switch", { name: /Visible/ }));
        fireEvent.click(form().getByRole("switch", { name: /Open in new tab/ }));

        const contact = presenter.vm.tree.find(item => item.id === "contact");
        expect(contact?.hidden).toBe(true);
        expect(contact?.openIn).toBe("blank");
    });

    it("shows a server data error on the URL input and other issues on top", async () => {
        const { presenter, updateMenu } = await renderPanels();
        updateMenu.mockResolvedValueOnce(
            Result.fail(
                new DomainError({
                    code: "NavigationMenus/Menu/ValidationError",
                    message: "Validation failed.",
                    data: {
                        issues: [
                            {
                                path: "nodes.contact.data.url",
                                nodeId: "contact",
                                code: "invalid",
                                message: "Enter a valid URL."
                            },
                            {
                                path: "nodes.contact.overrides",
                                nodeId: "contact",
                                code: "invalid",
                                message: "Overrides are not allowed."
                            }
                        ]
                    }
                })
            )
        );
        act(() => {
            presenter.updateNode("legacy", { title: "Legacy links" });
        });

        await act(async () => {
            await presenter.save();
        });

        expect(formHeading().textContent).toBe("Contact");
        expect(screen.getByText("Enter a valid URL.")).toBeTruthy();
        expect(screen.getByText("Overrides are not allowed.")).toBeTruthy();
    });

    it("lists a repeated other issue twice, without a key warning", async () => {
        const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const { presenter, updateMenu } = await renderPanels();
        const overrides = {
            path: "nodes.contact.overrides",
            nodeId: "contact",
            code: "invalid",
            message: "Overrides are not allowed."
        };
        updateMenu.mockResolvedValueOnce(
            Result.fail(
                new DomainError({
                    code: "NavigationMenus/Menu/ValidationError",
                    message: "Validation failed.",
                    data: { issues: [overrides, overrides] }
                })
            )
        );
        act(() => {
            presenter.updateNode("legacy", { title: "Legacy links" });
        });

        await act(async () => {
            await presenter.save();
        });

        expect(screen.getAllByText("Overrides are not allowed.")).toHaveLength(2);
        const keyWarnings = consoleError.mock.calls.filter(call =>
            String(call[0]).includes("same key")
        );
        expect(keyWarnings).toEqual([]);
        consoleError.mockRestore();
    });

    it("renders the custom fields from listNodeFields with the field count", async () => {
        const { presenter } = await renderPanels({ nodeFields: ONE_FIELD });
        selectNode(presenter, "contact");

        expect(screen.getByText("Custom fields")).toBeTruthy();
        expect(screen.getByText("1 field added by your developers")).toBeTruthy();
        // FormView renders the form's layout; its field renderers come from the admin config.
        const layout = presenter.nodeForm.vm.customFieldsForm?.vm.layout ?? [];
        const row = layout[0];
        expect(row?.type === "row" ? row.fields.map(field => field.name) : []).toEqual(["badge"]);
    });

    it("counts several custom fields", async () => {
        const { presenter } = await renderPanels({
            nodeFields: {
                fields: [
                    ...ONE_FIELD.fields,
                    { ...ONE_FIELD.fields[0], fieldId: "note", label: "Note" }
                ],
                layout: [["badge"], ["note"]]
            }
        });
        selectNode(presenter, "contact");

        expect(screen.getByText("2 fields added by your developers")).toBeTruthy();
    });

    it("shows the no-form note for a type without registration", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "shop");

        const note = screen.getByText("This node type has no settings.");
        expect(note.closest("[role=alert]")).toBeNull();
        expect(formHeading().textContent).toBe("Test page");
        expect(typeSelect().textContent).toContain("Test page");
        expect(screen.getByText("Provided by Website Builder")).toBeTruthy();
        const titleInput = textInput(/Title/);
        expect(titleInput.hasAttribute("required")).toBe(false);
        expect(titleInput.getAttribute("aria-required")).not.toBe("true");
        expect(form().getByRole("switch", { name: /Visible/ })).toBeTruthy();
    });

    it("marks Title required for a registered type", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "contact");

        expect(presenter.nodeForm.vm.titleRequired).toBe(true);
        expect(screen.queryByText("Provided by Website Builder")).toBeNull();
    });

    it("asks before changing an external node with a URL to a group", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "contact");

        await pickType("Group");

        expect(presenter.vm.dialog?.kind).toBe("changeType");
        expect(presenter.vm.tree.find(item => item.id === "contact")?.type).toBe("external");
    });

    it("asks before a list type moves the children up", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "company");

        await pickType("Test list");

        expect(presenter.vm.dialog?.kind).toBe("changeType");
        expect(presenter.vm.tree[0].children[0].type).toBe("group");
        expect(presenter.nodeForm.vm.typeChangeRefusal).toBeNull();
    });

    it("shows the refusal of a type change as the field's validation", async () => {
        // The fixture has two list nodes; these fill the menu to the limit.
        const extraNodes = Array.from({ length: MAX_LIST_NODES - 2 }, (_, index) =>
            node(`list${index}`, `List ${index}`, [], { type: "testList" })
        );
        const { presenter } = await renderPanels({ extraNodes });
        selectNode(presenter, "company");

        await pickType("Test list");

        expect(presenter.vm.dialog).toBeNull();
        expect(presenter.vm.tree[0].children[0].type).toBe("group");
        expect(presenter.nodeForm.vm.typeChangeRefusal).not.toBeNull();
        expect(screen.getByText(presenter.nodeForm.vm.typeChangeRefusal ?? "")).toBeTruthy();
    });

    it("shows the warning and no fields for an unknown type", async () => {
        const { presenter } = await renderPanels();
        selectNode(presenter, "legacy");

        expect(
            screen.getByText(
                "This node type is not available. The node is hidden on the website with everything under it. You can move or delete it."
            )
        ).toBeTruthy();
        expect(form().queryByRole("combobox", { name: /Node type/ })).toBeNull();
        expect(form().queryByRole("textbox", { name: /Title/ })).toBeNull();
        expect(form().queryByRole("switch")).toBeNull();
    });

    it("disables every input and shows no edit actions when read-only", async () => {
        const { presenter } = await renderPanels({ canEdit: false, nodeFields: ONE_FIELD });
        selectNode(presenter, "contact");

        expect(textInput(/Title/).disabled).toBe(true);
        expect(textInput(/URL/).disabled).toBe(true);
        expect(typeSelect().hasAttribute("disabled")).toBe(true);
        for (const control of form().getAllByRole("switch")) {
            expect(control.hasAttribute("disabled")).toBe(true);
        }
        expect(form().queryByRole("button", { name: "Add child" })).toBeNull();
    });

    describe("node actions while read-only", () => {
        const openHeaderActions = async (): Promise<void> => {
            fireEvent.keyDown(form().getByRole("button", { name: "Node actions" }), {
                key: "Enter"
            });
            await screen.findByRole("menu");
        };

        const reasonOf = (name: string): string | null => {
            const item = screen.getByRole("menuitem", { name });
            expect(item.getAttribute("aria-disabled")).toBe("true");
            const id = item.closest("span[aria-describedby]")?.getAttribute("aria-describedby");
            return id ? (document.getElementById(id)?.textContent ?? null) : null;
        };

        const expectOnlyCopyIdEnabled = (reason: string): void => {
            expect(
                screen.getByRole("menuitem", { name: "Copy node id" }).getAttribute("aria-disabled")
            ).not.toBe("true");
            for (const name of [
                "Add child",
                "Move up",
                "Move down",
                "Indent",
                "Outdent",
                "Delete"
            ]) {
                expect(reasonOf(name)).toBe(reason);
            }
        };

        it("on an older revision, gives the open-latest reason", async () => {
            const { presenter } = await renderPanels({ revision: "main#0001" });
            selectNode(presenter, "contact");

            await openHeaderActions();

            expectOnlyCopyIdEnabled("Open the latest revision to use this.");
        });

        it("without edit permission, gives the permission reason", async () => {
            const { presenter } = await renderPanels({ canEdit: false });
            selectNode(presenter, "contact");

            await openHeaderActions();

            expectOnlyCopyIdEnabled("You are not allowed to edit menus.");
        });

        it("while the menu is duplicating, gives the duplicating reason", async () => {
            const { presenter } = await renderPanels({ duplicating: true });
            selectNode(presenter, "contact");

            await openHeaderActions();

            expectOnlyCopyIdEnabled(
                "This menu is being duplicated. You can edit it when duplication finishes."
            );
        });
    });

    describe("focus after a rejected save", () => {
        it("focuses the first field in error in DOM order: the URL before Title", async () => {
            const { presenter, updateMenu } = await renderPanels();

            await saveRejected(presenter, updateMenu, CONTACT_URL_AND_TITLE);

            expect(formHeading().textContent).toBe("Contact");
            expect(document.activeElement).toBe(textInput(/URL/));
        });

        it("focuses Title when it is the only field in error", async () => {
            const { presenter, updateMenu } = await renderPanels();

            await saveRejected(presenter, updateMenu, [CONTACT_URL_AND_TITLE[0]]);

            expect(document.activeElement).toBe(textInput(/Title/));
        });

        it("focuses the lead form's field of a list node, before Title", async () => {
            const { presenter, updateMenu } = await renderPanels();

            await saveRejected(presenter, updateMenu, [
                {
                    path: "nodes.news.title",
                    nodeId: "news",
                    code: "required",
                    message: "Enter a title."
                },
                {
                    path: "nodes.news.data.source",
                    nodeId: "news",
                    code: "required",
                    message: "Choose a model."
                }
            ]);

            expect(formHeading().textContent).toBe("News");
            expect(document.activeElement).toBe(form().getByRole("textbox", { name: "Lead" }));
        });

        it("focuses the first control of the where wrapper for a nested where issue", async () => {
            const { presenter, updateMenu } = await renderPanels();

            await saveRejected(presenter, updateMenu, [
                {
                    path: "nodes.news.data.where.AND.0.title_eq",
                    nodeId: "news",
                    code: "invalid",
                    message: "Not a valid condition."
                }
            ]);

            expect(formHeading().textContent).toBe("News");
            expect(document.activeElement).toBe(form().getByRole("textbox", { name: "Condition" }));
        });

        it("skips a field in error without an enabled control and focuses the next one", async () => {
            const { presenter, updateMenu } = await renderPanels({
                news: { data: { locked: true } }
            });

            await saveRejected(presenter, updateMenu, [
                {
                    path: "nodes.news.title",
                    nodeId: "news",
                    code: "required",
                    message: "Enter a title."
                },
                {
                    path: "nodes.news.data.source",
                    nodeId: "news",
                    code: "required",
                    message: "Choose a model."
                }
            ]);

            expect(formHeading().textContent).toBe("News");
            expect(document.activeElement).toBe(textInput(/Title/));
        });

        it("leaves the focus where it is when nodes are selected without a request", async () => {
            const { presenter, updateMenu } = await renderPanels();
            await saveRejected(presenter, updateMenu, CONTACT_URL_AND_TITLE);
            const outside = document.createElement("button");
            document.body.appendChild(outside);
            outside.focus();

            selectNode(presenter, "plc");
            expect(document.activeElement).toBe(outside);
            // Contact still has its issues: selecting it again does not focus its URL.
            selectNode(presenter, "contact");
            expect(document.activeElement).toBe(outside);
            outside.remove();
        });

        it("does not focus again when the panel mounts after a request", async () => {
            const { presenter, updateMenu } = await renderPanels();
            await saveRejected(presenter, updateMenu, CONTACT_URL_AND_TITLE);
            cleanup();
            expect(document.activeElement).toBe(document.body);

            render(
                <AdminUiProvider>
                    <div data-testid={"form"}>
                        <NodeFormPanel presenter={presenter} />
                    </div>
                </AdminUiProvider>
            );

            expect(formHeading().textContent).toBe("Contact");
            expect(document.activeElement).toBe(document.body);
        });

        it("focuses the first field in error when mounted after a load that applied kept issues", async () => {
            const { presenter } = await renderPanels({ keptIssues: CONTACT_URL_AND_TITLE });

            expect(formHeading().textContent).toBe("Contact");
            expect(document.activeElement).toBe(textInput(/URL/));
            expect(presenter.nodeFormFocus.focusRequest).toBeNull();
        });

        it("does not move the focus again when the panel remounts after the opened focus", async () => {
            const { presenter } = await renderPanels({ keptIssues: CONTACT_URL_AND_TITLE });
            expect(document.activeElement).toBe(textInput(/URL/));
            cleanup();
            expect(document.activeElement).toBe(document.body);

            render(
                <AdminUiProvider>
                    <div data-testid={"form"}>
                        <NodeFormPanel presenter={presenter} />
                    </div>
                </AdminUiProvider>
            );

            expect(formHeading().textContent).toBe("Contact");
            expect(document.activeElement).toBe(document.body);
        });

        it("moves no focus when mounted after a load without kept issues", async () => {
            const { presenter } = await renderPanels();

            expect(presenter.nodeFormFocus.focusRequest).toBeNull();
            expect(document.activeElement).toBe(document.body);
        });

        it("moves no focus when no field of the form is marked", async () => {
            const { presenter, updateMenu } = await renderPanels();

            await saveRejected(presenter, updateMenu, [
                {
                    path: "nodes.news.data.draft",
                    nodeId: "news",
                    code: "invalid",
                    message: "Too long."
                }
            ]);

            expect(formHeading().textContent).toBe("News");
            expect(form().getByText("draft: Too long.")).toBeTruthy();
            expect(document.activeElement).toBe(document.body);
        });

        it("focuses the value of the unfinished condition row, not the first control", async () => {
            const { presenter, updateMenu } = await renderPanels({
                extraNodes: [node("rules", "Rules", [], { type: "testConditions" })]
            });
            selectNode(presenter, "rules");
            expect(presenter.vm.dirty).toBe(true);

            await act(async () => {
                await presenter.save();
            });

            expect(updateMenu).not.toHaveBeenCalled();
            const second = within(form().getByRole("group", { name: "Condition 2" }));
            expect(document.activeElement).toBe(second.getByRole("textbox", { name: "Value" }));
            expect(form().getByText(`Save attempt ${presenter.saveAttempt}`)).toBeTruthy();
        });

        it("keeps the unfinished row of a node while another node is selected", async () => {
            const { presenter } = await renderPanels({
                extraNodes: [node("rules", "Rules", [], { type: "testConditions" })]
            });
            selectNode(presenter, "rules");

            selectNode(presenter, "contact");
            expect(presenter.vm.dirty).toBe(true);
            expect(presenter.vm.incompleteIds).toEqual(["rules"]);

            selectNode(presenter, "rules");
            expect(form().getByText("Kept: second row")).toBeTruthy();
            expect(form().getByText("Show unfinished: false")).toBeTruthy();
        });

        it("tags a node with an unfinished row as incomplete, then as fix errors after a refused save", async () => {
            const { presenter } = await renderPanels({
                extraNodes: [node("rules", "Rules", [], { type: "testConditions" })]
            });
            selectNode(presenter, "rules");
            selectNode(presenter, "contact");
            const tree = () => within(screen.getByTestId("tree"));
            expect(tree().getByText("Incomplete")).toBeTruthy();
            expect(tree().queryByText("Fix errors")).toBeNull();

            await act(async () => {
                await presenter.save();
            });

            expect(presenter.vm.selectedId).toBe("rules");
            expect(tree().getByText("Fix errors")).toBeTruthy();
            expect(tree().queryByText("Incomplete")).toBeNull();
            expect(form().getByText("Show unfinished: true")).toBeTruthy();
        });

        it("focuses the unfinished row of another node once its form has loaded", async () => {
            const { presenter, updateMenu } = await renderPanels({
                extraNodes: [node("rules", "Rules", [], { type: "testConditions" })]
            });
            selectNode(presenter, "rules");
            selectNode(presenter, "contact");
            const describeLoad = deferred();
            const foldersLoad = deferred();
            conditionsLoads = { describe: describeLoad.promise, folders: foldersLoad.promise };

            await act(async () => {
                await presenter.save();
            });
            expect(updateMenu).not.toHaveBeenCalled();
            expect(formHeading().textContent).toBe("Rules");
            expect(document.activeElement).toBe(document.body);

            await act(async () => {
                describeLoad.resolve();
            });
            expect(form().getByRole("group", { name: "Condition 2" })).toBeTruthy();
            expect(document.activeElement).toBe(document.body);

            await act(async () => {
                foldersLoad.resolve();
            });
            const second = within(form().getByRole("group", { name: "Condition 2" }));
            await vi.waitFor(() =>
                expect(document.activeElement).toBe(second.getByRole("textbox", { name: "Value" }))
            );
        });

        it("does not take the focus after a click in the form while it loads", async () => {
            const { presenter } = await renderPanels({
                extraNodes: [node("rules", "Rules", [], { type: "testConditions" })]
            });
            selectNode(presenter, "rules");
            selectNode(presenter, "contact");
            const describeLoad = deferred();
            const foldersLoad = deferred();
            conditionsLoads = { describe: describeLoad.promise, folders: foldersLoad.promise };
            await act(async () => {
                await presenter.save();
            });

            fireEvent.mouseDown(form().getByText("Kept: second row"));
            await act(async () => {
                describeLoad.resolve();
                foldersLoad.resolve();
            });

            await act(async () => {
                await new Promise(resolve => setTimeout(resolve, 0));
            });
            expect(document.activeElement).toBe(document.body);
        });

        it("does not take the focus after a click on the form heading while it loads", async () => {
            const { presenter } = await renderPanels({
                extraNodes: [node("rules", "Rules", [], { type: "testConditions" })]
            });
            selectNode(presenter, "rules");
            selectNode(presenter, "contact");
            const describeLoad = deferred();
            const foldersLoad = deferred();
            conditionsLoads = { describe: describeLoad.promise, folders: foldersLoad.promise };
            await act(async () => {
                await presenter.save();
            });

            fireEvent.mouseDown(formHeading());
            await act(async () => {
                describeLoad.resolve();
                foldersLoad.resolve();
            });

            await act(async () => {
                await new Promise(resolve => setTimeout(resolve, 0));
            });
            expect(form().getByRole("group", { name: "Condition 2" })).toBeTruthy();
            expect(document.activeElement).toBe(document.body);
        });

        it("does not take the focus in another node selected while the form loads", async () => {
            const { presenter } = await renderPanels({
                extraNodes: [
                    node("rules", "Rules", [], { type: "testConditions" }),
                    node("more", "More rules", [], { type: "testConditions" })
                ]
            });
            selectNode(presenter, "rules");
            selectNode(presenter, "more");
            selectNode(presenter, "contact");
            const describeLoad = deferred();
            const foldersLoad = deferred();
            conditionsLoads = { describe: describeLoad.promise, folders: foldersLoad.promise };
            await act(async () => {
                await presenter.save();
            });
            expect(formHeading().textContent).toBe("Rules");

            selectNode(presenter, "more");
            await act(async () => {
                describeLoad.resolve();
                foldersLoad.resolve();
            });

            await act(async () => {
                await new Promise(resolve => setTimeout(resolve, 0));
            });
            expect(formHeading().textContent).toBe("More rules");
            expect(document.activeElement).toBe(document.body);
        });

        it("moves no focus in a read-only editor", async () => {
            // A read-only editor still unpublishes; its rejection carries the validation issues.
            const { presenter, unpublishMenu } = await renderPanels({
                canEdit: false,
                published: true
            });
            unpublishMenu.mockResolvedValueOnce(
                Result.fail(validationError(CONTACT_URL_AND_TITLE))
            );

            await act(async () => {
                await presenter.unpublish();
            });
            await act(async () => {
                await presenter.confirmRevisionWrite();
            });

            expect(formHeading().textContent).toBe("Contact");
            expect(document.activeElement).toBe(document.body);
        });
    });

    describe("list and link types", () => {
        it("shows the placement control for a list type and writes the placement", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "news");

            const group = form().getByRole("radiogroup", { name: "Show pages" });
            expect(group.getAttribute("aria-orientation")).toBe("horizontal");
            expect(within(group).getByText("As children")).toBeTruthy();
            expect(
                within(group).getByText("Under this node, which is a link or label itself.")
            ).toBeTruthy();
            expect(within(group).getByText("In line")).toBeTruthy();
            expect(
                within(group).getByText("In place of this node, next to its siblings.")
            ).toBeTruthy();
            const [children, inline] = within(group).getAllByRole("radio");
            expect(children.getAttribute("aria-checked")).toBe("true");

            act(() => {
                fireEvent.click(inline);
            });

            expect(presenter.vm.tree.find(item => item.id === "news")?.expandPlacement).toBe(
                "inline"
            );
            expect(inline.getAttribute("aria-checked")).toBe("true");
        });

        it("shows a list node's header like the NodeList artboard", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "news");

            expect(form().getByText("Updates by itself")).toBeTruthy();
            expect(form().queryByRole("button", { name: "Add child" })).toBeNull();
            expect(form().getByRole("button", { name: "Node actions" })).toBeTruthy();
        });

        it("keeps the type label and Add child on a node that does not expand", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "pricing");

            expect(form().queryByText("Updates by itself")).toBeNull();
            expect(form().getAllByText("Test link").length).toBeGreaterThan(0);
            expect(form().getByRole("button", { name: "Add child" })).toBeTruthy();
        });

        it("removes the placement again with As children, so the editor is not dirty", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "news");
            const loaded = presenter.vm.tree.find(item => item.id === "news");
            const radio = (index: number): HTMLElement =>
                within(form().getByRole("radiogroup", { name: "Show pages" })).getAllByRole(
                    "radio"
                )[index];

            act(() => {
                fireEvent.click(radio(1));
            });
            expect(presenter.vm.dirty).toBe(true);
            act(() => {
                fireEvent.click(radio(0));
            });

            const news = presenter.vm.tree.find(item => item.id === "news");
            expect(Object.hasOwn(news ?? {}, "expandPlacement")).toBe(false);
            expect(news).toStrictEqual(loaded);
            expect(presenter.vm.dirty).toBe(false);
        });

        it("orders Title, placement, then the data form for a list type", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "news");

            const title = textInput(/Title/);
            const placement = form().getByRole("radiogroup", { name: "Show pages" });
            const data = form().getByRole("textbox", { name: "Draft" });
            expect(isBefore(title, placement)).toBe(true);
            expect(isBefore(placement, data)).toBe(true);
            expect(form().getByText("Shown only when pages appear as children.")).toBeTruthy();
        });

        it("puts the lead form right after Node type, before Title, placement and the data form", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "news");

            const type = typeSelect();
            const lead = form().getByRole("textbox", { name: "Lead" });
            const title = textInput(/Title/);
            const placement = form().getByRole("radiogroup", { name: "Show pages" });
            const data = form().getByRole("textbox", { name: "Draft" });
            expect(isBefore(type, lead)).toBe(true);
            expect(isBefore(lead, title)).toBe(true);
            expect(isBefore(lead, placement)).toBe(true);
            expect(isBefore(lead, data)).toBe(true);
        });

        it("hands the lead form the node's data and the same onChange as the data form", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "news");

            fireEvent.change(form().getByRole("textbox", { name: "Lead" }), {
                target: { value: "blog" }
            });

            expect(presenter.nodeForm.vm.node?.data.source).toBe("blog");
            expect(form().getByRole<HTMLInputElement>("textbox", { name: "Lead" }).value).toBe(
                "blog"
            );
            expect(presenter.vm.dirty).toBe(true);
        });

        it("renders no lead form for a type without one", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "contact");

            expect(form().queryByRole("textbox", { name: "Lead" })).toBeNull();
        });

        it("shows the list preview beside a list node's form", async () => {
            const { presenter } = await renderPanels({
                previewRows: [
                    { key: "r1", title: "Spring sale", url: "/spring-sale", reason: null }
                ]
            });
            selectNode(presenter, "news");
            loadPreview();

            expect(await form().findByText("/spring-sale")).toBeTruthy();
            const preview = form().getByText("Preview");
            expect(isBefore(formHeading(), preview)).toBe(true);
            expect(isBefore(form().getByRole("textbox", { name: "Draft" }), preview)).toBe(true);
            expect(form().getByText("1 matching · read only")).toBeTruthy();
        });

        it("puts a list node's form and preview in one form frame, so they line up when wrapped", async () => {
            const { presenter } = await renderPanels({
                previewRows: [
                    { key: "r1", title: "Spring sale", url: "/spring-sale", reason: null }
                ]
            });
            selectNode(presenter, "news");
            loadPreview();

            await form().findByText("/spring-sale");
            const frame = formHeading().closest(".webiny-data-list");
            expect(frame).not.toBeNull();
            expect(frame?.contains(form().getByText("Preview"))).toBe(true);
            expect(screen.getByTestId("form").querySelectorAll(".webiny-data-list").length).toBe(1);
        });

        it("shows no list preview for other types or without edit permission", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "contact");
            expect(form().queryByText("Preview")).toBeNull();
            cleanup();

            const readOnly = await renderPanels({ canEdit: false });
            selectNode(readOnly.presenter, "news");
            expect(form().queryByText("Preview")).toBeNull();
        });

        it("keeps the data form before Title for other types", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "contact");

            expect(isBefore(textInput(/URL/), textInput(/Title/))).toBe(true);
            expect(form().queryByRole("radiogroup")).toBeNull();
        });

        it("disables the placement control when read-only", async () => {
            const { presenter } = await renderPanels({ canEdit: false });
            selectNode(presenter, "news");

            for (const radio of form().getAllByRole("radio")) {
                expect(radio.hasAttribute("disabled")).toBe(true);
            }
        });

        it("does not share a data form's local state between two nodes of one type", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "news");
            fireEvent.change(form().getByRole("textbox", { name: "Draft" }), {
                target: { value: "typed for news" }
            });

            selectNode(presenter, "products");

            expect(form().getByRole<HTMLInputElement>("textbox", { name: "Draft" }).value).toBe("");
        });

        it("shows the inherited title tag, placeholder and description", async () => {
            const { presenter } = await renderPanels();
            selectNode(presenter, "pricing");

            expect(form().getByText("Uses page title")).toBeTruthy();
            expect(textInput(/Title/).getAttribute("placeholder")).toBe("Pricing plans");
            expect(
                form().getByText(
                    "Empty, so it shows the page's title. Type to use a different one in this menu."
                )
            ).toBeTruthy();

            fireEvent.change(textInput(/Title/), { target: { value: "Plans" } });

            expect(form().queryByText("Uses page title")).toBeNull();
        });

        it("renders a form that reports its target title from an effect and settles", async () => {
            const { presenter } = await renderPanels();
            linkFormRenders.length = 0;
            selectNode(presenter, "pricing");

            expect(textInput(/Title/).getAttribute("placeholder")).toBe("Pricing plans");
            expect(linkFormRenders.length).toBeLessThanOrEqual(3);
            expect(presenter.vm.dirty).toBe(false);
        });

        it("passes the menu language to the data form", async () => {
            const { presenter } = await renderPanels();
            linkFormRenders.length = 0;
            selectNode(presenter, "pricing");

            expect(linkFormRenders.length).toBeGreaterThan(0);
            for (const props of linkFormRenders) {
                expect(props.language).toBe("en-US");
            }
        });

        it("passes the editor's language label to the data form", async () => {
            const { presenter } = await renderPanels();
            linkFormRenders.length = 0;
            selectNode(presenter, "pricing");

            expect(linkFormRenders.length).toBeGreaterThan(0);
            const [first] = linkFormRenders;
            expect(first.languageLabel("en-US")).toBe("English (US)");
            expect(first.languageLabel("xx-XX")).toBe("xx-XX");
        });

        it("keeps onChange and onTargetTitle stable across renders of one node", async () => {
            const { presenter } = await renderPanels();
            linkFormRenders.length = 0;
            selectNode(presenter, "pricing");

            act(() => {
                fireEvent.change(textInput(/Title/), { target: { value: "Plans" } });
            });

            expect(linkFormRenders.length).toBeGreaterThan(1);
            const [first] = linkFormRenders;
            for (const props of linkFormRenders) {
                expect(props.onChange).toBe(first.onChange);
                expect(props.onTargetTitle).toBe(first.onTargetTitle);
                expect(props.languageLabel).toBe(first.languageLabel);
            }
        });
    });

    describe("copy note", () => {
        const COPY_NOTE =
            "From English (US). The next sync replaces these fields with the original's.";

        it("sits above the placement and the data form for a node from the original", async () => {
            const { presenter } = await renderPanels({ copy: true });
            selectNode(presenter, "products");

            const note = form().getByText(COPY_NOTE);
            expect(isBefore(note, form().getByRole("radiogroup", { name: "Show pages" }))).toBe(
                true
            );
            expect(isBefore(note, form().getByRole("textbox", { name: "Draft" }))).toBe(true);
        });

        it("is not shown for a node from the original without a data form", async () => {
            const { presenter } = await renderPanels({ copy: true });
            act(() => {
                presenter.updateNode("about", { sourceNodeId: "src-about" });
            });
            selectNode(presenter, "about");

            expect(form().queryByText(COPY_NOTE)).toBeNull();
        });

        it("is not shown for a node added in the copy or outside a copy", async () => {
            const { presenter } = await renderPanels({ copy: true });
            selectNode(presenter, "news");
            expect(form().queryByText(COPY_NOTE)).toBeNull();
            cleanup();

            const second = await renderPanels();
            selectNode(second.presenter, "products");
            expect(form().queryByText(COPY_NOTE)).toBeNull();
        });
    });

    describe("copy parts", () => {
        const COPY: ISetupOptions = {
            copy: true,
            original: [node("src-contact", "Kontakt original")],
            contact: { sourceNodeId: "src-contact", needsTranslation: true }
        };

        const nodeActions = (): HTMLElement => form().getByRole("button", { name: "Node actions" });

        it("shows the original's title read-only", async () => {
            const { presenter } = await renderPanels(COPY);
            selectNode(presenter, "contact");

            const original = textInput(/Original title \(English \(US\)\)/);
            expect(original.value).toBe("Kontakt original");
            expect(original.readOnly).toBe(true);
            expect(original.disabled).toBe(false);
        });

        it("says the type's title is used when the original has none", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                original: [node("src-contact", "", [], { type: "external" })]
            });
            selectNode(presenter, "contact");

            expect(textInput(/Original title/).value).toBe("Uses the External link title");
        });

        it("shows no original for a node added in the copy or outside a copy", async () => {
            const { presenter } = await renderPanels({ copy: true });
            selectNode(presenter, "contact");
            expect(form().queryByRole("textbox", { name: /Original title/ })).toBeNull();
            cleanup();

            const second = await renderPanels({ ...COPY, copy: false });
            selectNode(second.presenter, "contact");
            expect(form().queryByRole("textbox", { name: /Original title/ })).toBeNull();
            expect(form().queryByRole("button", { name: "Mark as translated" })).toBeNull();
        });

        it("marks the node as translated and as reviewed from the header", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                contact: { ...COPY.contact, changedBySync: true }
            });
            const translated = vi.spyOn(presenter.copyEditor, "markTranslated");
            const reviewed = vi.spyOn(presenter.copyEditor, "markReviewed");
            selectNode(presenter, "contact");

            fireEvent.click(form().getByRole("button", { name: "Mark as translated" }));
            expect(translated).toHaveBeenCalledWith(["contact"]);
            fireEvent.click(form().getByRole("button", { name: "Mark as reviewed" }));
            expect(reviewed).toHaveBeenCalledWith(["contact"]);
        });

        it("offers only the marks that apply", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                contact: { sourceNodeId: "src-contact" }
            });
            selectNode(presenter, "contact");

            expect(form().queryByRole("button", { name: "Mark as translated" })).toBeNull();
            expect(form().queryByRole("button", { name: "Mark as reviewed" })).toBeNull();
        });

        it("walks the flagged nodes from the header", async () => {
            const { presenter } = await renderPanels(COPY);
            const select = vi.spyOn(presenter.copyEditor, "selectFlagged");
            selectNode(presenter, "contact");

            expect(form().getByText(/flagged$/)).toBeTruthy();
            fireEvent.click(form().getByRole("button", { name: "Previous flagged node" }));
            expect(select).toHaveBeenCalledWith("previous");
            fireEvent.click(form().getByRole("button", { name: "Next flagged node" }));
            expect(select).toHaveBeenCalledWith("next");
        });

        it("keeps the flagged walk in a read-only editor, without marks", async () => {
            const { presenter } = await renderPanels({ ...COPY, canEdit: false });
            const select = vi.spyOn(presenter.copyEditor, "selectFlagged");
            selectNode(presenter, "contact");

            expect(form().getByText("Node 2 of 2 flagged")).toBeTruthy();
            fireEvent.click(form().getByRole("button", { name: "Previous flagged node" }));
            expect(select).toHaveBeenCalledWith("previous");
            fireEvent.click(form().getByRole("button", { name: "Next flagged node" }));
            expect(select).toHaveBeenCalledWith("next");
            expect(form().queryByRole("button", { name: "Mark as translated" })).toBeNull();
            expect(form().queryByRole("button", { name: "Add child" })).toBeNull();
        });

        it("walks the flagged nodes of an original, without marks", async () => {
            const { presenter } = await renderPanels({
                buildNodeIssues: { plc: [{ code: "notLive" }] }
            });
            const select = vi.spyOn(presenter.copyEditor, "selectFlagged");
            selectNode(presenter, "plc");

            expect(form().getByText("Node 1 of 2 flagged")).toBeTruthy();
            fireEvent.click(form().getByRole("button", { name: "Next flagged node" }));
            expect(select).toHaveBeenCalledWith("next");
            fireEvent.click(form().getByRole("button", { name: "Previous flagged node" }));
            expect(select).toHaveBeenCalledWith("previous");
            expect(form().queryByRole("button", { name: "Mark as translated" })).toBeNull();
            expect(form().queryByRole("button", { name: "Mark as reviewed" })).toBeNull();
            expect(form().queryByRole("textbox", { name: /Original title/ })).toBeNull();
        });

        it("keeps the marks out of the header node actions, and in the row's", async () => {
            const { presenter } = await renderPanels(COPY);
            selectNode(presenter, "contact");

            fireEvent.keyDown(nodeActions(), { key: "Enter" });
            expect(await screen.findByRole("menuitem", { name: "Copy node id" })).toBeTruthy();
            expect(screen.queryByRole("menuitem", { name: "Mark as translated" })).toBeNull();
        });

        it("keeps the marks in the row's node actions menu", async () => {
            const { presenter } = await renderPanels(COPY);
            selectNode(presenter, "contact");

            const rowActions = within(screen.getByTestId("tree")).getByRole("button", {
                name: "Node actions"
            });
            fireEvent.keyDown(rowActions, { key: "Enter" });
            expect(
                await screen.findByRole("menuitem", { name: "Mark as translated" })
            ).toBeTruthy();
        });

        it("shows the was-text under the title", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                contact: { ...COPY.contact, sourceTitleBefore: "Old" }
            });
            selectNode(presenter, "contact");

            expect(
                form().getByText('English (US) changed in the last sync (was "Old").')
            ).toBeTruthy();
        });

        it("shows the problem alert", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                buildNodeIssues: { contact: [{ code: "notLive" }] }
            });
            selectNode(presenter, "contact");

            expect(
                form().getByText(
                    "The target of this node is unpublished or deleted. Pick another one."
                )
            ).toBeTruthy();
        });

        it("focuses the picker from the not-live alert's action", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                buildNodeIssues: { contact: [{ code: "notLive" }] }
            });
            selectNode(presenter, "contact");

            fireEvent.click(form().getByRole("button", { name: "Pick a page" }));

            const active: Element | null = document.activeElement;
            expect(form().getByRole("textbox", { name: /URL/i })).toBe(active);
        });

        it("focuses the last field of the form, after a select before it", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                buildNodeIssues: { news: [{ code: "notLive" }] }
            });
            selectNode(presenter, "news");

            fireEvent.click(form().getByRole("button", { name: "Pick an entry" }));

            expect(document.activeElement).toBe(form().getByRole("textbox", { name: "Draft" }));
            expect(document.activeElement).not.toBe(
                form().getByRole("combobox", { name: "Model" })
            );
        });

        it("has no action on the not-live alert of a type without pick text", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                buildNodeIssues: { pricing: [{ code: "notLive" }] }
            });
            selectNode(presenter, "pricing");

            expect(form().getByText(/is unpublished or deleted/)).toBeTruthy();
            expect(form().queryByRole("button", { name: /^Pick/ })).toBeNull();
        });

        it("has no action on the missing-translation alert", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                buildNodeIssues: { contact: [{ code: "missingTranslation" }] }
            });
            selectNode(presenter, "contact");

            expect(form().getByText(/There is no .* version of this target yet/)).toBeTruthy();
            expect(form().queryByRole("button", { name: "Pick a page" })).toBeNull();
        });

        it("has no pick action in a read-only copy", async () => {
            const { presenter } = await renderPanels({
                ...COPY,
                canEdit: false,
                buildNodeIssues: { contact: [{ code: "notLive" }] }
            });
            selectNode(presenter, "contact");

            expect(form().getByText(/is unpublished or deleted/)).toBeTruthy();
            expect(form().queryByRole("button", { name: "Pick a page" })).toBeNull();
        });

        it("disables the non-translatable fields of a node from the original", async () => {
            const { presenter } = await renderPanels({ ...COPY, nodeFields: ONE_FIELD });
            presenter.updateNode("contact", { extensions: { badge: "x" } });
            selectNode(presenter, "contact");

            const field = presenter.nodeForm.vm.customFieldsForm?.field("badge");
            expect(field?.vm.disabled).toBe(true);
            expect(field?.vm.note).toBe(
                "Not translated: the next sync replaces it with the original's value."
            );
        });
    });

    describe("invalid query (PageListStates fixtures)", () => {
        const LIMIT_MESSAGE = "Use 100 or less. The maximum changed after this rule was saved.";
        const ALERT_TITLE = "This rule is no longer valid";
        const CHILDREN_TEXT =
            "The last build skipped it, so the live menu shows none of its pages. The whole node is hidden on the website until you fix the field marked below.";
        const INLINE_TEXT =
            "The last build skipped it, so its pages are missing from the live menu. The nodes around it are not affected. Fix the field marked below.";

        /** A page list whose limit is above the new maximum, skipped by the last build. */
        const LIMIT_STATE: ISetupOptions = {
            news: { data: { limit: 150 } },
            buildNodeIssues: {
                news: [{ code: "queryInvalid", reason: "invalidData", field: "limit" }]
            },
            previewIssues: {
                news: [
                    { path: "nodes.news.data.limit", code: "invalidData", message: LIMIT_MESSAGE }
                ]
            }
        };

        /** A page list whose order is no longer available, shown in line. */
        const SORT_STATE: ISetupOptions = {
            news: { data: { sort: ["title_ASC"] }, expandPlacement: "inline" },
            buildNodeIssues: {
                news: [{ code: "queryInvalid", reason: "invalidData", field: "sort" }]
            },
            previewIssues: {
                news: [
                    {
                        path: "nodes.news.data.sort.0",
                        code: "invalidData",
                        message: "This order is no longer available."
                    }
                ]
            }
        };

        /** Pending preview answers (the generated rows of an expanded list node) have arrived. */
        const settle = async (): Promise<void> => {
            await act(async () => {
                await Promise.resolve();
            });
        };

        it("shows the header tag, the alert by placement and the field error (children)", async () => {
            const { presenter } = await renderPanels(LIMIT_STATE);
            await settle();
            selectNode(presenter, "news");
            loadPreview();

            const tag = await form().findByText("Rule invalid");
            expect(isBefore(formHeading(), tag)).toBe(true);
            expect(isBefore(form().getByText("Updates by itself"), tag)).toBe(true);
            expect(form().getByText(ALERT_TITLE)).toBeTruthy();
            expect(form().queryByRole("heading", { level: 6 })).toBeNull();
            expect(form().getByText(ALERT_TITLE).className).toContain("font-semibold");
            expect(form().getByText(CHILDREN_TEXT)).toBeTruthy();
            expect(form().getByText(`limit: ${LIMIT_MESSAGE}`)).toBeTruthy();
        });

        it("shows the preview field errors after Load preview, not before", async () => {
            const { presenter, previewListNodes } = await renderPanels(LIMIT_STATE);
            await settle();
            selectNode(presenter, "news");
            await settle();

            expect(form().queryByText(`limit: ${LIMIT_MESSAGE}`)).toBeNull();
            expect(previewListNodes).not.toHaveBeenCalled();

            loadPreview();

            expect(await form().findByText(`limit: ${LIMIT_MESSAGE}`)).toBeTruthy();
            expect(previewListNodes).toHaveBeenCalledTimes(1);
        });

        it("shows the in line text and the error on the sort entry", async () => {
            const { presenter } = await renderPanels(SORT_STATE);
            await settle();
            selectNode(presenter, "news");
            loadPreview();

            expect(await form().findByText(INLINE_TEXT)).toBeTruthy();
            expect(form().getByText("sort.0: This order is no longer available.")).toBeTruthy();
        });

        it("shows an unedited invalid node's field error without a request", async () => {
            const { presenter, previewListNodes } = await renderPanels(LIMIT_STATE);
            act(() => presenter.setExpandedIds(["news"]));
            await settle();
            expect(presenter.generated.vm.loadingIds).toEqual([]);
            const calls = previewListNodes.mock.calls.length;

            selectNode(presenter, "news");

            expect(form().getByText(`limit: ${LIMIT_MESSAGE}`)).toBeTruthy();
            expect(previewListNodes.mock.calls.length).toBe(calls);
        });

        it("is not shown once the preview is clean", async () => {
            const { presenter } = await renderPanels({
                ...LIMIT_STATE,
                previewIssues: {},
                previewRows: []
            });
            await settle();
            selectNode(presenter, "news");
            loadPreview();

            expect(await form().findByText("Nothing matches yet.")).toBeTruthy();
            expect(form().queryByText("Rule invalid")).toBeNull();
            expect(form().queryByText(ALERT_TITLE)).toBeNull();
        });

        it("without edit permission, only for the published latest revision", async () => {
            const draft = await renderPanels({ ...LIMIT_STATE, canEdit: false });
            await settle();
            selectNode(draft.presenter, "news");
            expect(form().queryByText("Rule invalid")).toBeNull();
            cleanup();

            const published = await renderPanels({
                ...LIMIT_STATE,
                canEdit: false,
                published: true
            });
            await settle();
            selectNode(published.presenter, "news");
            expect(form().getByText("Rule invalid")).toBeTruthy();
            expect(form().getByText(CHILDREN_TEXT)).toBeTruthy();
        });

        it("a draft shows the softer notice; its button is the only thing that loads the preview", async () => {
            const { presenter, previewListNodes } = await renderPanels(LIMIT_STATE);
            await settle();
            selectNode(presenter, "news");
            await settle();

            expect(form().getByText("Check rule")).toBeTruthy();
            expect(form().getByText("This rule may no longer be valid")).toBeTruthy();
            expect(form().queryByText("Rule invalid")).toBeNull();
            expect(previewListNodes).not.toHaveBeenCalled();

            const button = form().getByRole("button", { name: "Load preview" });
            expect(button.closest("[role='alert']")).not.toBeNull();
            fireEvent.click(button);

            expect(await form().findByText("Rule invalid")).toBeTruthy();
            expect(form().queryByText("Check rule")).toBeNull();
            expect(previewListNodes).toHaveBeenCalledTimes(1);
        });

        it("marks no field from a preview that is not ready", async () => {
            const { presenter } = await renderPanels({
                previewIssues: {
                    news: [
                        {
                            path: "nodes.news.data.modelId",
                            code: "invalidData",
                            message: "Pick a model."
                        }
                    ]
                }
            });
            await settle();
            selectNode(presenter, "news");
            loadPreview();

            expect(await form().findByText("Complete the form to see a preview.")).toBeTruthy();
            expect(form().queryByText(/Pick a model/)).toBeNull();
        });
    });
});
