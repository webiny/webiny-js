import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Mock } from "vitest";
import { makeAutoObservable, observableRef, reaction, runInAction } from "mobx";
import { Container } from "@webiny/di";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/treeEdits.js";
import { updateNode } from "~/admin/domain/menuTree/treeEdits.js";
import { findNode } from "~/admin/domain/menuTree/treeQueries.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import type { EditorNodeType, MenuEditorVm } from "../abstractions.js";
import type { EditorHost } from "../EditorHost.js";
import type { MenuSettingsPresenter } from "../MenuSettings/abstractions.js";
import type { EditorNotifier } from "../EditorNotifier.js";
import type { GeneratedRowsPresenter } from "../GeneratedRows/abstractions.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { ListPreviewPresenter, ListPreviewVm } from "../ListPreview/abstractions.js";
import type { MenuIssues } from "../mapValidationIssues.js";
import type { NodeValidationIssues } from "../mapValidationIssues.js";
import { MenuDraft } from "../MenuDraft.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import { NodeFormPresenter as Abstraction } from "./abstractions.js";
import { NodeFormPresenter } from "./NodeFormPresenter.js";

const node = (
    id: string,
    type: string,
    children: EditorNode[] = [],
    extra: Partial<EditorNode> = {}
): EditorNode => ({
    id,
    type,
    title: id.toUpperCase(),
    data: {},
    extensions: {},
    children,
    ...extra
});

const nodeType = (
    type: string,
    label: string,
    group: string | null,
    config: NodeTypeConfig | null,
    expands = false
): EditorNodeType => ({
    type,
    label,
    group,
    expands,
    icon: config?.icon ?? null,
    description: config?.description ?? null,
    config,
    overridableSettings: []
});

const EXTERNAL_ICON = React.createElement("span");
const ExternalForm = (): null => null;

/** Server order: a typed list first, then Basic, an unregistered bridge type and an ungrouped one. */
const NODE_TYPES: EditorNodeType[] = [
    nodeType(
        "testList",
        "Test list",
        "Website",
        {
            type: "testList",
            placementLabel: "Show pages",
            titleDescription: () => "Shown only when pages appear as children.",
            itemNoun: "pages"
        },
        true
    ),
    nodeType("group", "Group", "Basic", { type: "group", linkless: true }),
    nodeType("external", "External link", "Basic", {
        type: "external",
        icon: EXTERNAL_ICON,
        form: ExternalForm,
        titleRequired: item => item.data.url !== "none"
    }),
    nodeType("bridgePage", "Page", "Website", null),
    nodeType("loose", "Loose", null, {
        type: "loose",
        titleFallbackTag: "Uses page title",
        titleDescription: item => (item.title ? undefined : "Empty, so it shows the page's title.")
    })
];

const NODE_FIELDS: NodeFieldsData = {
    fields: [
        {
            fieldId: "description",
            type: "text",
            label: "Description",
            translatable: true,
            required: false
        },
        {
            fieldId: "priority",
            type: "number",
            label: "Priority",
            translatable: false,
            required: false
        }
    ],
    layout: [["description"], ["priority"]]
};

/**
 * about(team(ext)), page, mystery, list, link, synced — ext is an external link, page an
 * unregistered type, list an expanding type, link a type with an inherited title, synced a node
 * from the original.
 */
const createTree = (): EditorNode[] => [
    node("about", "group", [
        node("team", "group", [
            node("ext", "external", [], {
                title: "",
                data: { url: "https://x.test" },
                extensions: { description: "Old", legacy: 1 }
            })
        ])
    ]),
    node("page", "bridgePage"),
    node("mystery", "mysteryType"),
    node("list", "testList"),
    node("link", "loose", [], { title: "" }),
    node("synced", "external", [], { sourceNodeId: "src-1" })
];

const NO_ISSUES: Record<string, NodeValidationIssues> = {};

const HIDDEN_PREVIEW: ListPreviewVm = {
    visible: false,
    requested: false,
    loading: false,
    rows: [],
    shown: 0,
    total: null,
    allRows: [],
    dialogOpen: false,
    title: "",
    notReady: null,
    issues: [],
    generalIssues: [],
    queryError: null,
    failed: false,
    signal: null
};

/** An editor host holding only what the node form reads. */
class FakeEditorHost implements EditorHost {
    notifier: EditorNotifier | null = null;
    tree: EditorNode[] = createTree();
    selectedId: string | null = null;
    readOnly = false;
    saving = false;
    isCopy = false;
    sourceLanguageLabel: string | null = null;
    nodeTypes: EditorNodeType[] = NODE_TYPES;
    nodeFields: NodeFieldsData = NODE_FIELDS;
    nodeIssues: Record<string, NodeValidationIssues> = NO_ISSUES;
    changeNodeType: Mock = vi.fn(() => null);
    updates: EditorNodePatch[] = [];
    // The node form does not read it.
    generated = {} as unknown as GeneratedRowsPresenter.Interface;
    previewVm: ListPreviewVm = HIDDEN_PREVIEW;
    buildIssues: Record<string, MenuNodeIssue[]> = {};
    publishedRevisionId: string | null = null;
    dataUnchanged = true;
    // The node form does not read the menu draft in this task.
    draft = new MenuDraft();
    menuIssues: MenuIssues = { title: null, settings: {} };
    saveWarnings: SettingsWarning[] = [];
    // Not read in these tests.
    menuSettings = {} as unknown as MenuSettingsPresenter.Interface;

    constructor() {
        makeAutoObservable(this, {
            draft: false,
            menuSettings: false,
            tree: observableRef,
            nodeTypes: observableRef,
            nodeFields: observableRef,
            nodeIssues: observableRef,
            changeNodeType: false,
            updates: false,
            generated: false,
            previewVm: observableRef,
            buildIssues: observableRef
        });
    }

    /** The node form reads only the preview's `vm`. */
    get listPreview(): ListPreviewPresenter.Interface {
        return { vm: this.previewVm } as unknown as ListPreviewPresenter.Interface;
    }

    isNodeDataUnchanged(): boolean {
        return this.dataUnchanged;
    }

    nodeBuildIssues(nodeId: string): MenuNodeIssue[] {
        return this.buildIssues[nodeId] ?? [];
    }

    get vm(): MenuEditorVm {
        return {
            loading: false,
            loadError: null,
            menuId: "main",
            title: "Main menu",
            identifier: "main",
            language: null,
            languageLabel: "Any language",
            status: "draft",
            latestRevisionId: "main#0001",
            publishedRevisionId: this.publishedRevisionId,
            isCopy: this.isCopy,
            sourceLanguageLabel: this.sourceLanguageLabel,
            syncMode: null,
            readOnly: this.readOnly,
            readOnlyReason: this.readOnly ? "permission" : null,
            viewingRevision: null,
            dirty: false,
            saving: this.saving,
            savingText: null,
            building: false,
            duplicating: false,
            tree: this.tree,
            selectedId: this.selectedId,
            expandedIds: [],
            nodeTypes: this.nodeTypes,
            nodeFields: this.nodeFields,
            languageOptions: [],
            search: "",
            filterIds: null,
            moveDisabledReason: null,
            dialog: null,
            publishDisabledReason: null,
            nodeIssues: this.nodeIssues,
            generalIssues: [],
            menuIssues: this.menuIssues,
            listNodeCount: 0,
            listLimitReached: false,
            canEdit: !this.readOnly,
            canPublish: true,
            canUnpublish: true,
            canDelete: true,
            canReadSettings: true
        };
    }

    setTitle(title: string): void {
        this.draft.setTitle(title);
    }

    setMenuSetting(key: string, value: unknown): void {
        this.draft.setSetting(key, value);
    }

    removeMenuSetting(key: string): void {
        this.draft.removeSetting(key);
    }

    languageLabel(language: string | null): string {
        return language ?? "Any language";
    }

    updateNode(id: string, patch: EditorNodePatch): void {
        this.updates.push(patch);
        this.tree = updateNode(this.tree, id, patch);
        if (Object.hasOwn(this.nodeIssues, id)) {
            const nodeIssues = { ...this.nodeIssues };
            delete nodeIssues[id];
            this.nodeIssues = nodeIssues;
        }
    }

    select(id: string | null): void {
        this.selectedId = id;
    }
}

describe("NodeFormPresenter", () => {
    let presenter: Abstraction.Interface;
    let host: FakeEditorHost;

    const selected = (): EditorNode | null =>
        host.selectedId === null ? null : findNode(host.tree, host.selectedId);

    beforeEach(() => {
        vi.restoreAllMocks();
        const container = new Container();
        container.registerInstance(FormModelFactory, createTestFormModelFactory());
        container.register(NodeFormPresenter);
        presenter = container.resolve(Abstraction);
        host = new FakeEditorHost();
        presenter.attach(host);
    });

    afterEach(() => {
        presenter.dispose();
    });

    it("has no node without a selection", () => {
        expect(presenter.vm.node).toBeNull();
        expect(presenter.vm.customFieldsForm).toBeNull();
    });

    it("follows the host's selection", () => {
        host.select("team");
        expect(presenter.vm.node?.id).toBe("team");

        host.select("ext");
        expect(presenter.vm.node?.id).toBe("ext");
        expect(presenter.vm.typeLabel).toBe("External link");
        expect(presenter.vm.typeIcon).toBe(EXTERNAL_ICON);
    });

    it("shows the ancestor titles as the breadcrumb", () => {
        host.select("ext");
        expect(presenter.vm.breadcrumb).toBe("ABOUT › TEAM");

        host.select("about");
        expect(presenter.vm.breadcrumb).toBe("");
    });

    it("lists every server type grouped, Basic first, then the server order", () => {
        expect(presenter.vm.typeOptions).toEqual([
            { value: "group", label: "Group", group: "Basic" },
            { value: "external", label: "External link", group: "Basic" },
            { value: "testList", label: "Test list", group: "Website" },
            { value: "bridgePage", label: "Page", group: "Website" },
            { value: "loose", label: "Loose", group: "Other apps" }
        ]);
    });

    describe("kind", () => {
        it("is editable for a registered type", () => {
            host.select("ext");
            expect(presenter.vm.kind).toBe("editable");
        });

        it("is noForm for a server type without a registration", () => {
            host.select("page");
            expect(presenter.vm.kind).toBe("noForm");
            expect(presenter.vm.typeLabel).toBe("Page");
            expect(presenter.vm.typeIcon).toBeNull();
        });

        it("is unknown for a type the server does not list, with no custom fields form", () => {
            host.select("mystery");
            expect(presenter.vm.kind).toBe("unknown");
            expect(presenter.vm.customFieldsForm).toBeNull();
            expect(presenter.vm.typeOptions.map(option => option.value)).not.toContain(
                "mysteryType"
            );
        });

        it("is readOnly in a read-only editor", () => {
            host.select("ext");
            runInAction(() => {
                host.readOnly = true;
            });
            expect(presenter.vm.kind).toBe("readOnly");
            expect(presenter.vm.customFieldsForm?.field("description").vm.disabled).toBe(true);
        });

        it("is readOnly while saving", () => {
            host.select("ext");
            runInAction(() => {
                host.saving = true;
            });
            expect(presenter.vm.kind).toBe("readOnly");
        });
    });

    describe("titleRequired", () => {
        it("is true by default with a registration", () => {
            host.select("about");
            expect(presenter.vm.titleRequired).toBe(true);
        });

        it("comes from the registration's function", () => {
            host.select("ext");
            expect(presenter.vm.titleRequired).toBe(true);

            host.updateNode("ext", { data: { url: "none" } });
            expect(presenter.vm.titleRequired).toBe(false);
        });

        it("is false for an unregistered type", () => {
            host.select("page");
            expect(presenter.vm.titleRequired).toBe(false);
        });
    });

    it("hides open-in for a linkless type and shows it otherwise", () => {
        host.select("about");
        expect(presenter.vm.showOpenIn).toBe(false);

        host.select("ext");
        expect(presenter.vm.showOpenIn).toBe(true);

        host.select("page");
        expect(presenter.vm.showOpenIn).toBe(true);
    });

    it("sets and removes open in new tab", () => {
        host.select("ext");

        presenter.setOpenInNewTab(true);
        expect(selected()?.openIn).toBe("blank");

        presenter.setOpenInNewTab(false);
        expect(selected()?.openIn).toBeUndefined();
    });

    it("sets and removes hidden", () => {
        host.select("ext");

        presenter.setVisible(false);
        expect(selected()?.hidden).toBe(true);

        presenter.setVisible(true);
        expect(selected()?.hidden).toBeUndefined();
    });

    it("writes the title and data", () => {
        host.select("ext");

        presenter.setTitle("Partners");
        presenter.setData({ url: "https://y.test" });

        expect(selected()?.title).toBe("Partners");
        expect(selected()?.data).toEqual({ url: "https://y.test" });
    });

    it("keeps the tree when the data form reports data equal to the node's", () => {
        host.select("ext");
        const tree = host.tree;

        presenter.setData({ ...(selected()?.data ?? {}) });

        expect(host.tree).toBe(tree);
    });

    it("writes nothing on an unknown node or in a read-only editor", () => {
        host.select("mystery");
        presenter.setTitle("Changed");
        expect(selected()?.title).toBe("MYSTERY");

        host.select("ext");
        runInAction(() => {
            host.readOnly = true;
        });
        presenter.setVisible(false);
        expect(selected()?.hidden).toBeUndefined();
    });

    it("writes a field change back to extensions and keeps the form", () => {
        host.select("ext");
        const form = presenter.vm.customFieldsForm;
        expect(form?.field("description").getValue()).toBe("Old");
        expect(presenter.vm.customFieldsCount).toBe(2);

        form?.field("description").vm.onChange("New");
        form?.field("priority").vm.onChange("5");

        expect(selected()?.extensions).toEqual({ description: "New", priority: 5, legacy: 1 });
        expect(presenter.vm.customFieldsForm).toBe(form);
    });

    it("builds a new form for another node", () => {
        host.select("ext");
        const form = presenter.vm.customFieldsForm;

        host.select("about");

        expect(presenter.vm.customFieldsForm).not.toBe(form);
        expect(presenter.vm.customFieldsForm?.field("description").getValue()).toBeNull();
    });

    it("shows an extensions issue as that field's error and clears it on an edit", () => {
        host.select("ext");
        runInAction(() => {
            host.nodeIssues = {
                ext: {
                    title: "Title is required.",
                    data: {},
                    extensions: { description: "Too short." },
                    overrides: {},
                    other: []
                }
            };
        });

        const form = presenter.vm.customFieldsForm;
        expect(presenter.vm.issues.title).toBe("Title is required.");
        expect(form?.field("description").vm.validation).toEqual({
            isValid: false,
            message: "Too short."
        });

        form?.field("description").vm.onChange("Longer text");

        expect(presenter.vm.issues).toEqual({
            title: null,
            data: {},
            extensions: {},
            overrides: {},
            other: []
        });
        expect(form?.field("description").vm.validation.isValid).not.toBe(false);
    });

    it("keeps a nested issue key whole as a form-level error", () => {
        host.select("ext");
        runInAction(() => {
            host.nodeIssues = {
                ext: {
                    title: null,
                    data: {},
                    extensions: { "where.x": "Bad." },
                    overrides: {},
                    other: []
                }
            };
        });

        expect(presenter.vm.customFieldsForm?.errors).toEqual([
            { path: "where.x", message: "Bad." }
        ]);
    });

    it("puts a refused type change in typeChangeRefusal and clears it on another node", () => {
        host.select("about");
        host.changeNodeType.mockReturnValueOnce("Test list nodes can't have children.");

        presenter.setType("testList");

        expect(host.changeNodeType).toHaveBeenCalledWith("about", "testList");
        expect(presenter.vm.typeChangeRefusal).toBe("Test list nodes can't have children.");

        presenter.setType("external");
        expect(presenter.vm.typeChangeRefusal).toBeNull();

        host.changeNodeType.mockReturnValueOnce("Refused.");
        presenter.setType("testList");
        host.select("ext");
        expect(presenter.vm.typeChangeRefusal).toBeNull();
    });

    it("ignores an empty or unknown type value", () => {
        host.select("about");

        presenter.setType("");
        presenter.setType("nope");

        expect(host.changeNodeType).not.toHaveBeenCalled();
    });

    it("drops the form and the refusal on reset", () => {
        host.select("ext");
        host.changeNodeType.mockReturnValueOnce("Refused.");
        presenter.setType("testList");

        presenter.reset();

        expect(presenter.vm.customFieldsForm).toBeNull();
        expect(presenter.vm.typeChangeRefusal).toBeNull();
    });

    it("builds the form again after a dispose and the next reset", () => {
        presenter.dispose();
        host.select("ext");
        expect(presenter.vm.customFieldsForm).toBeNull();

        presenter.reset();
        host.select("about");
        host.select("ext");

        expect(presenter.vm.customFieldsForm?.field("description").getValue()).toBe("Old");
    });

    describe("placement", () => {
        it("is shown only for an expanding type, with the registration's label", () => {
            host.select("list");
            expect(presenter.vm.placement).toEqual({ label: "Show pages", value: "children" });

            host.select("ext");
            expect(presenter.vm.placement).toBeNull();

            host.select("mystery");
            expect(presenter.vm.placement).toBeNull();
        });

        it("falls back to the core label without a registration label", () => {
            runInAction(() => {
                host.nodeTypes = host.nodeTypes.map(item =>
                    item.type === "testList" ? { ...item, config: { type: "testList" } } : item
                );
            });
            host.select("list");
            expect(presenter.vm.placement?.label).toBe("Show items");
        });

        it("stores inline and stores children as absent", () => {
            host.select("list");

            presenter.setExpandPlacement("inline");
            expect(selected()?.expandPlacement).toBe("inline");
            expect(presenter.vm.placement?.value).toBe("inline");

            presenter.setExpandPlacement("children");
            expect(Object.hasOwn(selected() ?? {}, "expandPlacement")).toBe(false);
            expect(presenter.vm.placement?.value).toBe("children");
        });

        it("writes nothing in a read-only editor or for a type that does not expand", () => {
            host.select("list");
            runInAction(() => {
                host.saving = true;
            });
            presenter.setExpandPlacement("inline");
            expect(selected()?.expandPlacement).toBeUndefined();

            runInAction(() => {
                host.saving = false;
            });
            host.select("ext");
            presenter.setExpandPlacement("inline");
            expect(selected()?.expandPlacement).toBeUndefined();
        });
    });

    describe("inherited title", () => {
        it("shows the tag only while the title is empty", () => {
            host.select("link");
            expect(presenter.vm.titleTag).toBe("Uses page title");

            presenter.setTitle("Own title");
            expect(presenter.vm.titleTag).toBeNull();

            host.select("ext");
            presenter.setTitle("");
            expect(presenter.vm.titleTag).toBeNull();
        });

        it("keeps the target title per node as the placeholder", () => {
            presenter.setTargetTitle("link", "Pricing");
            host.select("link");
            expect(presenter.vm.titlePlaceholder).toBe("Pricing");

            presenter.setTargetTitle("link", null);
            expect(presenter.vm.titlePlaceholder).toBe("");

            presenter.setTargetTitle("link", "About us");
            host.select("ext");
            expect(presenter.vm.titlePlaceholder).toBe("");
            host.select("link");
            expect(presenter.vm.titlePlaceholder).toBe("About us");
        });

        it("keeps the stored entry when the target title did not change", () => {
            host.select("link");
            const placeholders: string[] = [];
            const stop = reaction(
                () => presenter.vm.titlePlaceholder,
                value => placeholders.push(value),
                { equals: () => false }
            );

            presenter.setTargetTitle("link", "Pricing");
            presenter.setTargetTitle("link", "Pricing");
            stop();

            expect(placeholders).toEqual(["Pricing"]);
        });

        it("has no placeholder for a type without a fallback tag", () => {
            presenter.setTargetTitle("ext", "Partners");
            host.select("ext");
            expect(presenter.vm.titlePlaceholder).toBe("");
        });

        it("clears the target title on a type change and on reset", () => {
            presenter.setTargetTitle("link", "Pricing");
            host.select("link");
            host.updateNode("link", { type: "external" });
            host.updateNode("link", { type: "loose" });
            expect(presenter.vm.titlePlaceholder).toBe("");

            presenter.setTargetTitle("link", "Pricing");
            presenter.reset();
            expect(presenter.vm.titlePlaceholder).toBe("");
        });

        it("takes the description from the registration only", () => {
            host.select("link");
            expect(presenter.vm.titleDescription).toBe("Empty, so it shows the page's title.");

            presenter.setTitle("Own title");
            expect(presenter.vm.titleDescription).toBeUndefined();

            host.select("list");
            expect(presenter.vm.titleDescription).toBe("Shown only when pages appear as children.");

            host.select("ext");
            expect(presenter.vm.titleDescription).toBeUndefined();
        });
    });

    describe("copy note", () => {
        it("is set for a list node from the original in a copy", () => {
            runInAction(() => {
                host.isCopy = true;
                host.sourceLanguageLabel = "English (US)";
                host.tree = updateNode(host.tree, "list", { sourceNodeId: "src-2" });
            });
            host.select("list");
            expect(presenter.vm.copyNote).not.toBeNull();
        });

        it("is not set for a node from the original without a data form or placement", () => {
            runInAction(() => {
                host.isCopy = true;
                host.sourceLanguageLabel = "English (US)";
                host.tree = updateNode(host.tree, "about", { sourceNodeId: "src-3" });
            });
            host.select("about");
            expect(presenter.vm.copyNote).toBeNull();
        });

        it("is set for a node from the original in a copy", () => {
            runInAction(() => {
                host.isCopy = true;
                host.sourceLanguageLabel = "English (US)";
            });
            host.select("synced");
            expect(presenter.vm.copyNote).toBe(
                "From English (US). The next sync replaces these fields with the original's."
            );

            host.select("ext");
            expect(presenter.vm.copyNote).toBeNull();
        });

        it("is not set outside a copy", () => {
            host.select("synced");
            expect(presenter.vm.copyNote).toBeNull();
        });
    });

    describe("preview field errors", () => {
        const preview = (extra: Partial<ListPreviewVm>): ListPreviewVm => ({
            ...HIDDEN_PREVIEW,
            visible: true,
            ...extra
        });

        const issue = (path: string, message: string, code = "invalidData") => ({
            path,
            code,
            message
        });

        it("land on their exact keys and the title issue on Title", () => {
            host.select("list");
            runInAction(() => {
                host.previewVm = preview({
                    issues: [
                        issue("nodes.list.data.where.AND.1.region", "Unknown field."),
                        issue("nodes.list.data.sort.0", "Not sortable."),
                        issue("nodes.list.data.limit", "Use 100 or less."),
                        issue("nodes.list.title", "Title is required.", "titleRequired"),
                        issue("nodes.list.data", "No longer valid.", "queryInvalid")
                    ]
                });
            });

            expect(presenter.vm.issues.data).toEqual({
                "where.AND.1.region": "Unknown field.",
                "sort.0": "Not sortable.",
                limit: "Use 100 or less."
            });
            expect(presenter.vm.issues.title).toBe("Title is required.");
            expect(presenter.vm.issues.other).toEqual([]);
        });

        it("sit under the save issues: save issues win per key", () => {
            host.select("list");
            runInAction(() => {
                host.nodeIssues = {
                    list: {
                        title: "Saved title issue.",
                        data: { limit: "Saved limit issue." },
                        extensions: {},
                        overrides: {},
                        other: ["Saved other."]
                    }
                };
                host.previewVm = preview({
                    issues: [
                        issue("nodes.list.data.limit", "Preview limit issue."),
                        issue("nodes.list.data.sort.0", "Preview sort issue."),
                        issue("nodes.list.title", "Preview title issue.", "titleRequired")
                    ]
                });
            });

            expect(presenter.vm.issues).toEqual({
                title: "Saved title issue.",
                data: { limit: "Saved limit issue.", "sort.0": "Preview sort issue." },
                extensions: {},
                overrides: {},
                other: ["Saved other."]
            });
        });

        it("merge nothing while the preview is not ready", () => {
            host.select("list");
            runInAction(() => {
                host.previewVm = preview({
                    notReady: "both",
                    issues: [
                        issue("nodes.list.data.modelId", "Pick a model."),
                        issue("nodes.list.title", "Title is required.", "titleRequired")
                    ]
                });
            });

            expect(presenter.vm.issues.data).toEqual({});
            expect(presenter.vm.issues.title).toBeNull();
        });
    });

    describe("query invalid", () => {
        const CHILDREN_TEXT =
            "The last build skipped it, so the live menu shows none of its pages. The whole node is hidden on the website until you fix the field marked below.";

        const signal = (hasDataIssue: boolean, hasQueryError = false): ListPreviewVm => ({
            ...HIDDEN_PREVIEW,
            visible: true,
            signal: { hasDataIssue, hasQueryError }
        });

        beforeEach(() => {
            runInAction(() => {
                host.buildIssues = { list: [{ code: "queryInvalid", field: "limit" }] };
            });
            host.select("list");
        });

        it("is shown with the build's queryInvalid and a preview data issue", () => {
            runInAction(() => {
                host.previewVm = signal(true);
            });

            expect(presenter.vm.queryInvalid).toEqual({
                confirmed: true,
                tag: "Query invalid",
                alertTitle: "This rule is no longer valid",
                alertText: CHILDREN_TEXT
            });
        });

        it("stays while the next preview loads, on the last answer's signal", () => {
            runInAction(() => {
                host.previewVm = { ...signal(true), loading: true };
            });

            expect(presenter.vm.queryInvalid).not.toBeNull();
        });

        it("follows the placement", () => {
            runInAction(() => {
                host.previewVm = signal(false, true);
                host.tree = updateNode(host.tree, "list", { expandPlacement: "inline" });
            });

            expect(presenter.vm.queryInvalid?.alertText).toBe(
                "The last build skipped it, so its pages are missing from the live menu. The nodes around it are not affected. Fix the field marked below."
            );
        });

        it("is hidden once the preview is clean", () => {
            runInAction(() => {
                host.previewVm = signal(false);
            });

            expect(presenter.vm.queryInvalid).toBeNull();
        });

        it("without a preview, only for the published latest revision and unchanged data", () => {
            expect(presenter.vm.queryInvalid).toBeNull();

            runInAction(() => {
                host.publishedRevisionId = "main#0001";
            });
            expect(presenter.vm.queryInvalid).not.toBeNull();

            runInAction(() => {
                host.dataUnchanged = false;
            });
            expect(presenter.vm.queryInvalid).toBeNull();
        });

        it("is null for a node the build did not skip", () => {
            runInAction(() => {
                host.previewVm = signal(true);
            });
            host.select("ext");

            expect(presenter.vm.queryInvalid).toBeNull();
        });
    });
});
