// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Container } from "@webiny/di";
import { DomainError, Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import { LocalStorage } from "@webiny/app/features/localStorage/abstractions.js";
import { ListLanguagesUseCase } from "@webiny/languages/admin/features/listLanguages/abstractions.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { NodeTypeInfo } from "~/admin/domain/NodeTypeInfo.js";
import { DeleteMenuRevisionUseCase } from "~/admin/features/DeleteMenuRevision/abstractions.js";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions.js";
import { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions.js";
import { createLoadMenuEditorFake } from "~/admin/testing/createLoadMenuEditorFake.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions.js";
import { ListMenuRevisionsUseCase } from "~/admin/features/ListMenuRevisions/abstractions.js";
import { ListNodeFieldsUseCase } from "~/admin/features/ListNodeFields/abstractions.js";
import { ListNodeTypesUseCase } from "~/admin/features/ListNodeTypes/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
import { PreviewListNodesUseCase } from "~/admin/features/PreviewListNodes/abstractions.js";
import { PublishMenuUseCase } from "~/admin/features/PublishMenu/abstractions.js";
import { RebuildMenuUseCase } from "~/admin/features/RebuildMenu/abstractions.js";
import { StopMenuBuildUseCase } from "~/admin/features/StopMenuBuild/abstractions.js";
import { UnpublishMenuUseCase } from "~/admin/features/UnpublishMenu/abstractions.js";
import { UpdateMenuUseCase } from "~/admin/features/UpdateMenu/abstractions.js";
import { ExternalNodeForm } from "~/admin/nodeTypes/ExternalNodeForm.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { MenuEditorPresenter as Abstraction } from "../abstractions.js";
import { MenuEditorPresenter } from "../MenuEditorPresenter.js";
import { BuildStatusPresenter } from "../BuildStatus/BuildStatusPresenter.js";
import { MenuBuildMessages } from "~/admin/features/MenuBuildMessages/MenuBuildMessages.js";
import { RevisionsPresenter } from "../Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "../GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "../NodeForm/NodeFormPresenter.js";
import { NodeFormPanel } from "./NodeFormPanel.js";
import { NodeTreePanel } from "./NodeTreePanel.js";

/* No SVG transform in the test runner. */
vi.mock("@webiny/icons/category.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/add.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/more_horiz.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/visibility.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/visibility_off.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/drag_indicator.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/chevron_right.svg", () => ({ ReactComponent: () => null }));
vi.mock("@webiny/icons/keyboard_arrow_down.svg", () => ({ ReactComponent: () => null }));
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
    nodeFields?: NodeFieldsData;
}

interface ISetupResult {
    presenter: Abstraction.Interface;
    updateMenu: ReturnType<typeof vi.fn>;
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

/** About(Company(PLC partners)), Shop (a type without registration), Legacy (unknown), Contact. */
const createTree = (): EditorNode[] => [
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
    node("contact", "Contact", [], { type: "external", data: { url: "https://example.com" } })
];

const NODE_TYPES: NodeTypeInfo[] = [
    { type: "group", label: "Group", group: "Basic", languageAware: false, expands: false },
    {
        type: "external",
        label: "External link",
        group: "Basic",
        languageAware: false,
        expands: false
    },
    {
        type: "testPage",
        label: "Test page",
        group: "Website Builder",
        languageAware: false,
        expands: false
    },
    { type: "testList", label: "Test list", group: null, languageAware: true, expands: true }
];

const CONFIGS: NodeTypeConfig[] = [
    { type: "group", linkless: true },
    { type: "external", form: ExternalNodeForm, defaultData: () => ({ url: "" }) }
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

const createDetails = (tree: EditorNode[]): MenuDetails => ({
    menu: {
        id: "main#0002",
        menuId: "main",
        version: 2,
        status: "draft",
        locked: false,
        title: "Main menu",
        language: "en-US",
        tree,
        savedOn: "2026-12-04T10:00:00.000Z",
        savedBy: null
    },
    group: { groupId: "group-main", rootMenuId: "main", slug: "main", duplicating: false },
    record: { menuId: "main", groupId: "group-main", source: null, syncMode: null },
    publishedRevisionId: null,
    token: {
        systemStamp: null,
        savedOn: "2026-12-04T10:00:00.000Z",
        latestRevisionId: "main#0002",
        publishedRevisionId: null
    }
});

const BUILD: MenuBuildStatus = {
    building: false,
    outdated: false,
    slugConflict: false,
    languages: [{ menuId: "main", language: "en-US", builtAt: null, error: null }],
    nodeIssues: {}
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

const createPresenter = async (options: ISetupOptions = {}): Promise<ISetupResult> => {
    const container = new Container();
    const details = createDetails(createTree());
    const canEdit = options.canEdit ?? true;
    container.registerInstance(GetMenuUseCase, {
        execute: vi.fn(async () => Result.ok(details))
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
        execute: vi.fn(async () => Result.ok(BUILD))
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
        canEdit: vi.fn(() => canEdit),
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
    container.register(MenuEditorPresenter);
    const presenter = container.resolve(Abstraction);
    presenter.setNodeTypeConfigs(CONFIGS);
    await presenter.load({ menuId: "main", revision: null });
    return { presenter, updateMenu };
};

const renderPanels = async (options: ISetupOptions = {}): Promise<ISetupResult> => {
    const result = await createPresenter(options);
    render(
        <AdminUiProvider>
            <div data-testid={"tree"}>
                <NodeTreePanel presenter={result.presenter} />
            </div>
            <div data-testid={"form"}>
                <NodeFormPanel presenter={result.presenter} />
            </div>
        </AdminUiProvider>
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

const formHeading = (): HTMLElement => form().getByRole("heading", { level: 4 });

const typeSelect = (): HTMLElement => form().getByRole("combobox", { name: /Node type/ });

const textInput = (name: RegExp): HTMLInputElement =>
    form().getByRole("textbox", { name }) as HTMLInputElement;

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

        expect(screen.getByText("This node type has no form in the admin yet.")).toBeTruthy();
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

    it("shows the refusal of a type change as the field's validation", async () => {
        const { presenter } = await renderPanels();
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
        expect(form().queryByRole("button", { name: "Node actions" })).toBeNull();
    });
});
