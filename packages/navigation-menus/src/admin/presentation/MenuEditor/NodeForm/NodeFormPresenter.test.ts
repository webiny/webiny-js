import React from "react";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import { afterEach } from "vitest";
import type { Mock } from "vitest";
import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import { reaction } from "mobx";
import { runInAction } from "mobx";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/index.js";
import type { SettingContextInput } from "~/admin/config/SettingContextInput.js";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { SettingsFieldConfig } from "~/admin/config/types.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodePatch } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import { EditorTreeEdits } from "~/admin/domain/menuTree/EditorTreeEdits.js";
import { EditorTree } from "~/admin/domain/menuTree/EditorTree.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { registerIdentifierFakes } from "~/admin/testing/registerIdentifierFakes.js";
import type { EditorNodeType } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { MenuEditorVm } from "~/admin/presentation/MenuEditor/abstractions.js";
import type { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import type { FlaggedPositionVm } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import { OriginalTitles } from "~/admin/presentation/MenuEditor/CopyEditor/OriginalTitles.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";
import type { NotBuiltMembers } from "~/admin/presentation/MenuEditor/NotBuiltMembers.js";
import { MenuSettingsPresenter as MenuSettingsAbstraction } from "~/admin/presentation/MenuEditor/MenuSettings/abstractions.js";
import { MenuSettingsPresenter } from "~/admin/presentation/MenuEditor/MenuSettings/MenuSettingsPresenter.js";
import type { EditorNotifier } from "~/admin/presentation/MenuEditor/EditorNotifier.js";
import type { GeneratedRowsPresenter } from "~/admin/presentation/MenuEditor/GeneratedRows/abstractions.js";
import type { MenuNodeIssue } from "~/admin/domain/MenuBuildStatus.js";
import type { ListPreviewPresenter } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { ListPreviewVm } from "~/admin/presentation/MenuEditor/ListPreview/abstractions.js";
import type { MenuIssues } from "~/admin/presentation/MenuEditor/ValidationIssues.js";
import type { NodeValidationIssues } from "~/admin/presentation/MenuEditor/ValidationIssues.js";
import { MenuDraft } from "~/admin/presentation/MenuEditor/MenuDraft.js";
import type { SettingsWarning } from "~/admin/domain/settings/SettingsWarning.js";
import type { MenuSettingsContext } from "~/admin/domain/settings/MenuSettingsContext.js";
import type { MenuSettingsLevel } from "~/admin/domain/settings/MenuSettingsContext.js";
import { LoadMenuSettingsUseCase } from "~/admin/features/LoadMenuSettings/abstractions/index.js";
import { SettingKeySegments } from "~/admin/features/SettingKeySegments/abstractions.js";
import { NavigationMenuPermissions } from "~/admin/features/NavigationMenuPermissions/abstractions.js";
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

/** One `overrideChanged` call on the fake host. */
interface IOverrideChange {
    nodeId: string;
    overrideKey: string;
}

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
    unfinishedKeys: string[] = [];
    overrideChanges: IOverrideChange[] = [];
    // Only the URL overrides tests attach a real one.
    menuSettings = {} as unknown as MenuSettingsAbstraction.Interface;
    copyActive = false;
    reviewActive = true;
    copyEditable = true;
    originalTitles = OriginalTitles.empty();
    flaggedPosition: FlaggedPositionVm | null = null;
    language: string | null = null;
    canReadSettings = true;

    constructor() {
        makeAutoObservable(this, {
            draft: false,
            menuSettings: false,
            tree: observableRef,
            originalTitles: observableRef,
            nodeTypes: observableRef,
            nodeFields: observableRef,
            nodeIssues: observableRef,
            changeNodeType: false,
            updates: false,
            overrideChanges: false,
            generated: false,
            previewVm: observableRef,
            buildIssues: observableRef
        });
    }

    /** The node form reads only the preview's `vm`. */
    get listPreview(): ListPreviewPresenter.Interface {
        return { vm: this.previewVm } as unknown as ListPreviewPresenter.Interface;
    }

    /** The node form reads only the copy editor's `vm`. */
    get copyEditor(): CopyEditorPresenter.Interface {
        return {
            vm: {
                active: this.copyActive,
                reviewActive: this.reviewActive,
                editable: this.copyEditable,
                readOnlyReason: null,
                originalTitles: this.originalTitles,
                sourceLanguageLabel: this.sourceLanguageLabel ?? "",
                flaggedPosition: this.flaggedPosition
            }
        } as unknown as CopyEditorPresenter.Interface;
    }

    isNodeDataUnchanged(): boolean {
        return this.dataUnchanged;
    }

    nodeBuildIssues(nodeId: string): MenuNodeIssue[] {
        return this.buildIssues[nodeId] ?? [];
    }

    identifierChanged(): void {
        // Not used here.
    }

    identifierLocked(): void {
        // Not used here.
    }

    openDuplicate(): void {
        // Not used here.
    }

    readonly notBuiltMembers = { member: () => null } as unknown as NotBuiltMembers;

    get vm(): MenuEditorVm {
        return {
            loading: false,
            loadError: null,
            menuId: "main",
            groupId: "group-main",
            title: "Main menu",
            identifier: "main",
            slugLocked: false,
            language: this.language,
            languageLabel: "Any language",
            status: "draft",
            latestRevisionId: "main#0001",
            publishedRevisionId: this.publishedRevisionId,
            isCopy: this.isCopy,
            sourceLanguageLabel: this.sourceLanguageLabel,
            syncMode: null,
            readOnly: this.readOnly,
            readOnlyReason: this.readOnly ? "permission" : null,
            readOnlyActionReason: null,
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
            fixErrorIds: [],
            incompleteIds: [],
            generalIssues: [],
            menuIssues: this.menuIssues,
            listNodeCount: 0,
            listLimitReached: false,
            canCreate: true,
            canEdit: !this.readOnly,
            canPublish: true,
            canUnpublish: true,
            canDelete: true,
            canDetach: false,
            detachDisabledReason: null,
            canDuplicate: true,
            duplicateDisabledReason: null,
            canDeleteMenu: true,
            deleteMenuDisabledReason: null,
            canReadSettings: this.canReadSettings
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

    overrideChanged(nodeId: string, overrideKey: string): void {
        this.overrideChanges.push({ nodeId, overrideKey });
        this.saveWarnings = this.saveWarnings.filter(
            warning =>
                warning.level !== "node" || warning.nodeId !== nodeId || warning.key !== overrideKey
        );
    }

    nodeLabel(node: EditorNode): string {
        return node.title || node.type;
    }

    languageLabel(language: string | null): string {
        return language ?? "Any language";
    }

    updateNode(id: string, patch: EditorNodePatch): void {
        this.updates.push(patch);
        this.tree = EditorTreeEdits.updateNode(this.tree, id, patch);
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
        host.selectedId === null ? null : EditorTree.findNode(host.tree, host.selectedId);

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

    it("stores the title with the picked data and drops it with other data", () => {
        host.select("ext");

        presenter.setData({ url: "https://y.test" }, "Partners");
        expect(host.updates).toEqual([
            { data: { url: "https://y.test" }, targetTitle: "Partners" }
        ]);

        presenter.setData({ url: "https://y.test" });
        expect(selected()?.targetTitle).toBe("Partners");

        presenter.setData({ url: "https://z.test" });
        expect(selected()).not.toHaveProperty("targetTitle");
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

    it("lists the keys with an issue: the Title's and each data key, not a data title key", () => {
        host.select("ext");
        runInAction(() => {
            host.nodeIssues = {
                ext: {
                    title: "Title is required.",
                    data: { url: "Enter a URL.", title: "Not the Title." },
                    extensions: {},
                    overrides: {},
                    other: []
                }
            };
        });

        expect(presenter.vm.issueKeys).toEqual(["url", "title"]);
    });

    it("maps nested data keys to their first segment and collapses duplicates", () => {
        host.select("ext");
        runInAction(() => {
            host.nodeIssues = {
                ext: {
                    title: "Title is required.",
                    data: {
                        "where.AND.0.title_eq": "Bad.",
                        "where.AND.1.slug_eq": "Bad.",
                        "sort.0": "Bad.",
                        limit: "Bad."
                    },
                    extensions: {},
                    overrides: {},
                    other: []
                }
            };
        });

        expect(presenter.vm.issueKeys).toEqual(["where", "sort", "limit", "title"]);
    });

    it("lists no key without an issue", () => {
        host.select("ext");

        expect(presenter.vm.issueKeys).toEqual([]);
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

            presenter.setData({ url: "/partners" }, "Partners");
            expect(presenter.vm.titlePlaceholder).toBe("Partners");
        });

        it("a title loaded on open changes no node", () => {
            host.select("link");
            const tree = host.tree;

            presenter.setTargetTitle("link", "Pricing");

            expect(host.tree).toBe(tree);
            expect(host.updates).toEqual([]);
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
                host.tree = EditorTreeEdits.updateNode(host.tree, "list", {
                    sourceNodeId: "src-2"
                });
            });
            host.select("list");
            expect(presenter.vm.copyNote).not.toBeNull();
        });

        it("is not set for a node from the original without a data form or placement", () => {
            runInAction(() => {
                host.isCopy = true;
                host.sourceLanguageLabel = "English (US)";
                host.tree = EditorTreeEdits.updateNode(host.tree, "about", {
                    sourceNodeId: "src-3"
                });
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

    describe("copy parts", () => {
        const startCopy = (): void => {
            runInAction(() => {
                host.isCopy = true;
                host.copyActive = true;
                host.language = "de-DE";
                host.sourceLanguageLabel = "English";
                host.originalTitles = OriginalTitles.from([node("src-1", "external")]);
            });
        };

        it("walks the flagged nodes of an original without the copy parts", () => {
            runInAction(() => {
                host.flaggedPosition = { index: 1, total: 1 };
            });
            host.select("synced");

            expect(presenter.vm.copy).toBeNull();
            expect(presenter.vm.flaggedText).toBe("Node 1 of 1 flagged");
        });

        it("has no walk outside review mode or without flagged nodes", () => {
            host.select("synced");
            expect(presenter.vm.flaggedText).toBe("");

            runInAction(() => {
                host.flaggedPosition = { index: 1, total: 1 };
                host.reviewActive = false;
            });
            expect(presenter.vm.flaggedText).toBe("");
        });

        it("walks the flagged nodes of a copy", () => {
            startCopy();
            runInAction(() => {
                host.flaggedPosition = { index: 2, total: 5 };
            });
            host.select("synced");

            expect(presenter.vm.flaggedText).toBe("Node 2 of 5 flagged");
        });

        it("is null when the copy editor is not active", () => {
            host.select("synced");
            expect(presenter.vm.copy).toBeNull();

            runInAction(() => {
                host.isCopy = true;
            });
            expect(presenter.vm.copy).toBeNull();
        });

        it("is built for a node in an active copy", () => {
            startCopy();
            host.select("synced");

            expect(presenter.vm.copy?.originalTitle).toBe("SRC-1");
            expect(presenter.vm.copy?.originalTitleLabel).toBe("Original title (English)");
            expect(presenter.vm.copy?.lockNonTranslatable).toBe(true);
        });

        it("replaces the title description with the was-text", () => {
            startCopy();
            runInAction(() => {
                host.tree = EditorTreeEdits.updateNode(host.tree, "list", {
                    sourceNodeId: "src-9",
                    sourceTitleBefore: "Old"
                });
            });
            host.select("list");

            expect(presenter.vm.titleDescription).toBe(
                'English changed in the last sync (was "Old").'
            );
        });

        it("keeps the type's title description without a was-text", () => {
            startCopy();
            host.select("list");

            expect(presenter.vm.titleDescription).toBe("Shown only when pages appear as children.");
        });

        it("builds the custom fields form again when the lock changes", () => {
            host.select("synced");
            const form = presenter.vm.customFieldsForm;
            expect(form?.field("priority").vm.disabled).toBe(false);

            startCopy();

            expect(presenter.vm.customFieldsForm).not.toBe(form);
            expect(presenter.vm.customFieldsForm?.field("priority").vm.disabled).toBe(true);
            expect(presenter.vm.customFieldsForm?.field("description").vm.disabled).toBe(false);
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
                tag: "Rule invalid",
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
                host.tree = EditorTreeEdits.updateNode(host.tree, "list", {
                    expandPlacement: "inline"
                });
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

    describe("URL overrides", () => {
        const DEFAULT_KEY = "cms.entryUrlTemplate";
        const ARTICLE_KEY = "cms.models.article.entryUrlTemplate";
        const OVERRIDE_KEY = "entryUrlTemplate";

        const CMS_ENTRY_TYPE: EditorNodeType = {
            ...nodeType("cmsEntry", "CMS entry", "CMS", { type: "cmsEntry" }),
            overridableSettings: [{ overrideKey: OVERRIDE_KEY, settingKey: DEFAULT_KEY }]
        };

        const CONTEXT_FIELDS: MenuSettingsContext["fields"] = [
            {
                key: DEFAULT_KEY,
                label: "Entry URL",
                group: "CMS",
                description: "How entry URLs look."
            },
            {
                key: "cms.models.*.entryUrlTemplate",
                label: "Entry URL",
                group: "CMS",
                description: null
            }
        ];

        const TemplateInput = (): null => null;

        /** A CMS-like ranking: at node level the node's model key comes first. */
        const CMS_FIELD: SettingsFieldConfig = {
            key: DEFAULT_KEY,
            input: TemplateInput,
            emptyValue: "/{slug}",
            cascadeKeys: (input: SettingContextInput) => {
                const modelId = input.node?.data.modelId;
                if (input.level === "node" && typeof modelId === "string") {
                    return [`cms.models.${modelId}.entryUrlTemplate`, DEFAULT_KEY];
                }
                return [input.settingKey];
            },
            previewContext: (input: SettingContextInput) => ({
                level: input.level,
                modelId: input.node?.data.modelId ?? null,
                language: input.language
            })
        };

        let loadMenuSettings: Mock;

        const entry = (id: string, overrides?: Record<string, unknown>): EditorNode =>
            node(id, "cmsEntry", [], { data: { modelId: "article" }, overrides });

        /** Attaches a real menu settings presenter loading these levels. */
        const attachSettings = (levels: MenuSettingsLevel[], loadError?: string): void => {
            const context: MenuSettingsContext = { levels, fields: CONTEXT_FIELDS };
            loadMenuSettings = vi.fn(async () => {
                if (loadError) {
                    return Result.fail(new DomainError({ message: loadError }));
                }
                return Result.ok(context);
            });
            const container = new Container();
            container.registerInstance(LoadMenuSettingsUseCase, {
                execute: loadMenuSettings
            } as unknown as LoadMenuSettingsUseCase.Interface);
            container.registerInstance(SettingKeySegments, {
                prefix: "cms.models",
                label: "Per model",
                list: vi.fn(async () => Result.ok([{ value: "article", label: "Article" }]))
            } as unknown as SettingKeySegments.Interface);
            registerIdentifierFakes(container);
            container.registerInstance(NavigationMenuPermissions, {
                canCreate: vi.fn(() => true)
            } as unknown as NavigationMenuPermissions.Interface);
            container.register(MenuSettingsPresenter);
            const menuSettings = container.resolve(MenuSettingsAbstraction);
            menuSettings.attach(host);
            menuSettings.setRegistrations([CMS_FIELD]);
            host.menuSettings = menuSettings;
        };

        const setup = async (
            levels: MenuSettingsLevel[],
            overrides?: Record<string, unknown>
        ): Promise<void> => {
            runInAction(() => {
                host.language = "de";
                host.nodeTypes = [...NODE_TYPES, CMS_ENTRY_TYPE];
                host.tree = [...host.tree, entry("entry", overrides), entry("entry2")];
            });
            attachSettings(levels);
            host.select("entry");
            await vi.waitFor(() => expect(presenter.vm.overrides?.loading).toBe(false));
        };

        const row = () => {
            const rows = presenter.vm.overrides?.rows ?? [];
            expect(rows).toHaveLength(1);
            return rows[0];
        };

        const usedLevels = (): string[] =>
            row()
                .chain.filter(item => item.used)
                .map(item => item.level.level);

        const ALL_LEVELS: MenuSettingsLevel[] = [
            { level: "language", values: { [DEFAULT_KEY]: "/de/{slug}" } },
            { level: "global", values: { [DEFAULT_KEY]: "/g/{slug}" } }
        ];

        it("has no section for types without overridable settings", async () => {
            await setup(ALL_LEVELS);

            host.select("about");
            expect(presenter.vm.overrides).toBeNull();
            host.select("ext");
            expect(presenter.vm.overrides).toBeNull();
            host.select("mystery");
            expect(presenter.vm.overrides).toBeNull();
        });

        it("shows a node override over the menu and language values, then the menu value after Use inherited", async () => {
            await setup(ALL_LEVELS, { [OVERRIDE_KEY]: "/node/{slug}" });
            host.setMenuSetting(DEFAULT_KEY, "/menu/{slug}");

            expect(row()).toMatchObject({
                key: OVERRIDE_KEY,
                label: "Entry URL (Article)",
                fieldLabel: "Entry URL (Article)",
                description: "How entry URLs look.",
                set: true,
                value: "/node/{slug}",
                source: { text: "Overridden on this node", variant: "accent-light" },
                actionText: "Use inherited",
                readOnly: false
            });
            expect(row().chain.map(item => item.level.level)).toEqual([
                "node",
                "menu",
                "language",
                "global"
            ]);
            expect(row().chain[0]).toMatchObject({ key: OVERRIDE_KEY, value: "/node/{slug}" });
            expect(usedLevels()).toEqual(["node"]);

            presenter.setOverride(OVERRIDE_KEY, undefined);

            expect(selected()?.overrides).toBeUndefined();
            expect(row()).toMatchObject({
                set: false,
                inheritedValue: "/menu/{slug}",
                source: { text: "From this menu", variant: "neutral-light" },
                actionText: "Override on this node"
            });
            expect(row().chain[0]).toMatchObject({ key: null, used: false });
            expect(usedLevels()).toEqual(["menu"]);
        });

        it("ranks a site-wide per-model value over a site-wide default through cascadeKeys", async () => {
            await setup([
                {
                    level: "global",
                    values: { [DEFAULT_KEY]: "/g/{slug}", [ARTICLE_KEY]: "/article/{slug}" }
                }
            ]);

            expect(row()).toMatchObject({
                set: false,
                inheritedValue: "/article/{slug}",
                source: { text: "From site-wide", variant: "neutral-light" }
            });
            expect(row().chain.find(item => item.used)).toMatchObject({ key: ARTICLE_KEY });
        });

        it("a language default beats a site-wide per-model value", async () => {
            await setup([
                { level: "language", values: { [DEFAULT_KEY]: "/de/{slug}" } },
                { level: "global", values: { [ARTICLE_KEY]: "/article/{slug}" } }
            ]);

            expect(row()).toMatchObject({
                inheritedValue: "/de/{slug}",
                source: { text: "From de" }
            });
        });

        it("Override on this node copies the inherited value", async () => {
            await setup(ALL_LEVELS);
            presenter.setOwnOverride(OVERRIDE_KEY);

            expect(selected()?.overrides).toEqual({ [OVERRIDE_KEY]: "/de/{slug}" });
            expect(row()).toMatchObject({
                set: true,
                source: { text: "Overridden on this node" }
            });
        });

        it("Override on this node writes the empty value when nothing is inherited", async () => {
            await setup([]);
            presenter.setOwnOverride(OVERRIDE_KEY);

            expect(selected()?.overrides).toEqual({ [OVERRIDE_KEY]: "/{slug}" });
        });

        it("keeps an emptied value and removes only the given key", async () => {
            await setup(ALL_LEVELS, { [OVERRIDE_KEY]: "/node/{slug}", other: 1 });

            presenter.setOverride(OVERRIDE_KEY, "");
            expect(selected()?.overrides).toEqual({ [OVERRIDE_KEY]: "", other: 1 });

            presenter.setOverride(OVERRIDE_KEY, undefined);
            expect(selected()?.overrides).toEqual({ other: 1 });
            expect(Object.hasOwn(selected()?.overrides ?? {}, OVERRIDE_KEY)).toBe(false);
        });

        it("lists a setting with nothing set as missing; Open settings needs canReadSettings", async () => {
            await setup([]);

            expect(presenter.vm.overrides).toMatchObject({
                missing: [{ field: "Entry URL", segment: "Article" }],
                canOpenSettings: true
            });
            expect(row().source).toEqual({ text: "Not set", variant: "neutral-light" });

            runInAction(() => {
                host.canReadSettings = false;
            });
            expect(presenter.vm.overrides?.canOpenSettings).toBe(false);

            presenter.setOverride(OVERRIDE_KEY, "/x");
            expect(presenter.vm.overrides?.missing).toEqual([]);
        });

        it("names the node type when the model has no segment label", async () => {
            await setup([]);
            runInAction(() => {
                host.tree = [
                    node("ghost", "cmsEntry", [], { data: { modelId: "ghost" }, overrides: {} })
                ];
            });
            host.select("ghost");

            await vi.waitFor(() =>
                expect(presenter.vm.overrides?.missing).toEqual([
                    { field: "Entry URL", segment: "CMS entry" }
                ])
            );
        });

        it("is not missing while something is inherited", async () => {
            await setup(ALL_LEVELS);

            expect(presenter.vm.overrides?.missing).toEqual([]);
        });

        it("shows the save issue and the node save warning of its key on the row", async () => {
            await setup(ALL_LEVELS, { [OVERRIDE_KEY]: "/node/{slug}" });
            const own: SettingsWarning = {
                level: "node",
                language: "de",
                nodeId: "entry",
                key: OVERRIDE_KEY,
                code: "unsafe",
                message: "The template looks wrong."
            };
            runInAction(() => {
                host.nodeIssues = {
                    entry: {
                        title: null,
                        data: {},
                        extensions: {},
                        overrides: { [OVERRIDE_KEY]: "The template is invalid." },
                        other: []
                    }
                };
                host.saveWarnings = [
                    own,
                    { ...own, nodeId: "entry2", message: "Other node." },
                    { ...own, key: "other", message: "Other key." },
                    { ...own, level: "menu", nodeId: null, message: "Menu level." }
                ];
            });

            expect(row().error).toBe("The template is invalid.");
            expect(row().warnings).toEqual(["The template looks wrong."]);

            presenter.setOverride(OVERRIDE_KEY, "/changed/{slug}");

            expect(row().error).toBeNull();
            expect(row().warnings).toEqual([]);
            // The host drops it too, so the form and the host agree.
            expect(host.overrideChanges).toEqual([{ nodeId: "entry", overrideKey: OVERRIDE_KEY }]);
            expect(host.saveWarnings).toHaveLength(3);

            // The next save's warnings show again.
            runInAction(() => {
                host.saveWarnings = [{ ...own }];
            });
            expect(row().warnings).toEqual(["The template looks wrong."]);
        });

        it("asks for the menu settings context once per editor visit", async () => {
            await setup(ALL_LEVELS);
            host.select("about");
            host.select("entry2");
            host.select("entry");

            expect(loadMenuSettings).toHaveBeenCalledTimes(1);
        });

        it("does not load the context for a node without overridable settings", () => {
            attachSettings(ALL_LEVELS);
            host.select("about");

            expect(loadMenuSettings).not.toHaveBeenCalled();
        });

        it("is loading, then shows the load error", async () => {
            runInAction(() => {
                host.nodeTypes = [...NODE_TYPES, CMS_ENTRY_TYPE];
                host.tree = [...host.tree, entry("entry")];
            });
            attachSettings([], "Could not load the settings.");
            host.select("entry");

            expect(presenter.vm.overrides).toMatchObject({ loading: true, rows: [] });
            await vi.waitFor(() => expect(presenter.vm.overrides?.loading).toBe(false));
            expect(presenter.vm.overrides).toMatchObject({
                error: "Couldn't load the menu settings.",
                rows: [],
                missing: []
            });
        });

        it("resolves the input and the node-level context of an override key", async () => {
            await setup(ALL_LEVELS);

            expect(presenter.inputFor(OVERRIDE_KEY)).toBe(TemplateInput);
            expect(presenter.contextFor(OVERRIDE_KEY)).toEqual({
                level: "node",
                modelId: "article",
                language: "de"
            });
            expect(presenter.contextFor("unknown")).toBeNull();
        });

        it("is read-only in a read-only or saving editor and refuses writes", async () => {
            await setup(ALL_LEVELS, { [OVERRIDE_KEY]: "/node/{slug}" });

            runInAction(() => {
                host.readOnly = true;
            });
            expect(row().readOnly).toBe(true);
            presenter.setOverride(OVERRIDE_KEY, undefined);
            presenter.setOwnOverride(OVERRIDE_KEY);
            expect(selected()?.overrides).toEqual({ [OVERRIDE_KEY]: "/node/{slug}" });

            runInAction(() => {
                host.readOnly = false;
                host.saving = true;
            });
            expect(row().readOnly).toBe(true);
            presenter.setOverride(OVERRIDE_KEY, "/x");
            expect(selected()?.overrides).toEqual({ [OVERRIDE_KEY]: "/node/{slug}" });
        });
    });
});
