import type { IFieldVM } from "../abstractions.js";
import type { IFormVM } from "../abstractions.js";
import type { IObjectFieldItemVM } from "../abstractions.js";
import type { IObjectFieldVM } from "../abstractions.js";
import type { ITabsNodeVM } from "../abstractions.js";
import type { LayoutNodeVM } from "../abstractions.js";

export type LayoutTreeNodeKind = "field" | "object" | "list" | "item" | "tab";

export interface ILayoutTreeNode {
    /** Unique within the tree. Stable across renders while the form keeps its shape. */
    id: string;
    kind: LayoutTreeNodeKind;
    label: string;
    /** Field type, for fields, objects and lists. */
    fieldType?: string;
    /** True for objects and lists that pick their fields from templates. */
    isTemplated?: boolean;
    /**
     * The path `form.focusField()` takes to bring this node into view. For containers it points
     * at the first field inside them, so focusing opens every collapsed level on the way.
     */
    focusPath: string | null;
    /**
     * Where the node's value is in the form data, as `form.field()` takes it: set on fields,
     * objects, lists and list items (`content.2`). Not set on tabs, which hold no value, nor on the
     * template level of a single templated object, which shares its object's path.
     */
    path?: string;
    /** The field's view model, on fields, objects and lists. */
    field?: IFieldVM;
    /** The template a list item uses, on items of a templated list. */
    templateId?: string;
    /** Set on tab nodes: activates the tab when the node is clicked. */
    activateTab?: () => void;
    /** This node's own validation message. */
    error?: string;
    /** True when this node or anything under it has a validation error. */
    hasErrors: boolean;
    /** How this node's value changed, when the tree was built with changes. */
    change?: LayoutTreeChangeKind;
    /** True when this node or anything under it changed. */
    hasChanges?: boolean;
    /** How many nodes under this one changed, not counting itself. */
    changeCount?: number;
    children: ILayoutTreeNode[];
}

/**
 * How a value changed: `changed`, an `added` list item, a list an item was `removed` from, or a
 * list item that `moved`.
 */
export type LayoutTreeChangeKind = "changed" | "added" | "removed" | "moved";

/**
 * Changed values by path, as `form.field()` takes it. The tree marks the nodes at those paths and
 * the containers above them.
 */
export type LayoutTreeChanges = ReadonlyMap<string, LayoutTreeChangeKind>;

/** Where a search text sits in a label. */
export interface ILayoutTreeLabelMatch {
    start: number;
    end: number;
}

/**
 * The fields of a form as a tree, nested the way the form nests them: tabs, objects, list items
 * and the fields inside them. The entry editor's Layout panel shows it.
 */
export class LayoutTree {
    constructor(public readonly nodes: ILayoutTreeNode[]) {}

    /** Walks the resolved layout of a form, so hidden fields and disabled tabs are left out. */
    static fromForm(form: IFormVM, changes?: LayoutTreeChanges | null): LayoutTree {
        const nodes = LayoutTree.walkLayout(form.layout, "");
        if (changes && changes.size > 0) {
            const marked = LayoutTree.markChanges(nodes, changes);
            return new LayoutTree(marked);
        }
        return new LayoutTree(nodes);
    }

    private static markChanges(
        nodes: ILayoutTreeNode[],
        changes: LayoutTreeChanges
    ): ILayoutTreeNode[] {
        return nodes.map(node => {
            const children = LayoutTree.markChanges(node.children, changes);
            let change: LayoutTreeChangeKind | undefined;
            if (node.path) {
                change = changes.get(node.path);
            }
            const hasChanges = !!change || children.some(child => child.hasChanges);
            const changeCount = children.reduce((count, child) => {
                return count + (child.change ? 1 : 0) + (child.changeCount ?? 0);
            }, 0);
            return { ...node, change, hasChanges, changeCount, children };
        });
    }

    /** The first occurrence of `needle` (already lower case) in `label`, or `null`. */
    static findLabelMatch(label: string, needle: string): ILayoutTreeLabelMatch | null {
        if (!needle) {
            return null;
        }
        const lowerLabel = label.toLowerCase();
        const start = lowerLabel.indexOf(needle);
        if (start === -1) {
            return null;
        }
        return { start, end: start + needle.length };
    }

    /**
     * Keeps the nodes whose label contains `query` (case-insensitive), plus the containers above
     * them, so a match is still shown where it sits in the form. A container that matches keeps its
     * whole subtree. An empty query returns this tree.
     */
    filter(query: string): LayoutTree {
        const needle = query.trim().toLowerCase();
        if (!needle) {
            return this;
        }
        const nodes = LayoutTree.filterNodes(this.nodes, needle);
        return new LayoutTree(nodes);
    }

    /** Only the nodes that changed, and the containers above them. */
    onlyChanged(): LayoutTree {
        return new LayoutTree(LayoutTree.changedNodes(this.nodes));
    }

    private static changedNodes(nodes: ILayoutTreeNode[]): ILayoutTreeNode[] {
        return nodes
            .filter(node => node.hasChanges)
            .map(node => ({ ...node, children: LayoutTree.changedNodes(node.children) }));
    }

    find(id: string): ILayoutTreeNode | null {
        return LayoutTree.findIn(this.nodes, id);
    }

    private static findIn(nodes: ILayoutTreeNode[], id: string): ILayoutTreeNode | null {
        for (const node of nodes) {
            if (node.id === id) {
                return node;
            }
            const child = LayoutTree.findIn(node.children, id);
            if (child) {
                return child;
            }
        }
        return null;
    }

    private static filterNodes(nodes: ILayoutTreeNode[], needle: string): ILayoutTreeNode[] {
        const result: ILayoutTreeNode[] = [];

        for (const node of nodes) {
            const label = node.label.toLowerCase();
            if (label.includes(needle)) {
                result.push(node);
                continue;
            }

            const children = LayoutTree.filterNodes(node.children, needle);
            if (children.length > 0) {
                result.push({ ...node, children });
            }
        }

        return result;
    }

    private static walkLayout(layout: LayoutNodeVM[], idPrefix: string): ILayoutTreeNode[] {
        const nodes: ILayoutTreeNode[] = [];

        layout.forEach((layoutNode, index) => {
            switch (layoutNode.type) {
                case "row":
                    for (const field of layoutNode.fields) {
                        // A passthrough object draws its children with no wrapper, so the tree lists them in its place.
                        if (LayoutTree.isPassthrough(field)) {
                            const prefix = `${idPrefix}${field.scopedName}:`;
                            const children = LayoutTree.walkLayout(field.layout, prefix);
                            nodes.push(...children);
                            continue;
                        }
                        if (LayoutTree.isShownInTree(field)) {
                            const node = LayoutTree.fieldNode(field, idPrefix);
                            nodes.push(node);
                        }
                    }
                    break;
                case "tabs": {
                    const tabs = LayoutTree.tabNodes(layoutNode, `${idPrefix}tabs${index}:`);
                    nodes.push(...tabs);
                    break;
                }
                default:
                    // Separators, alerts and elements hold no fields.
                    break;
            }
        });

        return nodes;
    }

    private static tabNodes(tabs: ITabsNodeVM, idPrefix: string): ILayoutTreeNode[] {
        const enabled = tabs.tabs.filter(tab => !tab.disabled);
        return enabled.map(tab => {
            const children = LayoutTree.walkLayout(tab.layout, `${idPrefix}${tab.id}:`);
            return {
                id: `${idPrefix}${tab.id}`,
                kind: "tab",
                label: tab.label,
                focusPath: null,
                activateTab: () => tabs.setActiveTab(tab.id),
                hasErrors: tab.hasErrors || children.some(child => child.hasErrors),
                children
            };
        });
    }

    /*
     * Paths are the field's `scopedName`, the same path `form.focusField()` resolves. Inside a list
     * item it carries the item index, which focusing needs.
     */
    private static fieldNode(field: IFieldVM, idPrefix: string): ILayoutTreeNode {
        const id = `${idPrefix}${field.scopedName}`;
        const error = LayoutTree.fieldError(field);
        const label = field.label || field.name;

        if (!LayoutTree.isObjectFieldVM(field)) {
            return {
                id,
                kind: "field",
                label,
                fieldType: field.type,
                focusPath: field.scopedName,
                path: field.scopedName,
                field,
                error,
                hasErrors: !!error,
                children: []
            };
        }

        let children: ILayoutTreeNode[];
        if (field.isList) {
            children = LayoutTree.listItemNodes(field, id);
        } else {
            children = LayoutTree.singleObjectChildren(field, id);
        }

        return {
            id,
            kind: field.isList ? "list" : "object",
            label,
            fieldType: field.type,
            isTemplated: field.isTemplated,
            focusPath: LayoutTree.firstFocusPath(children) ?? field.scopedName,
            path: field.scopedName,
            field,
            error,
            hasErrors: !!error || children.some(child => child.hasErrors),
            children
        };
    }

    private static singleObjectChildren(field: IObjectFieldVM, id: string): ILayoutTreeNode[] {
        const children = LayoutTree.walkLayout(field.layout, `${id}:`);

        if (!field.isTemplated) {
            return children;
        }

        const template = field.availableTemplates.find(t => t.id === field.activeTemplateId);
        if (!template) {
            return [];
        }

        // A templated single object gets one level for the picked template, as a list item would.
        return [
            {
                id: `${id}:${template.id}`,
                kind: "item",
                label: template.label,
                focusPath: LayoutTree.firstFocusPath(children),
                hasErrors: children.some(child => child.hasErrors),
                children
            }
        ];
    }

    private static listItemNodes(field: IObjectFieldVM, id: string): ILayoutTreeNode[] {
        return field.items.map((item, index) => {
            const children = LayoutTree.walkLayout(item.layout, `${id}:${item.key}:`);
            return {
                id: `${id}:${item.key}`,
                kind: "item",
                label: LayoutTree.itemLabel(field, item, index),
                focusPath: LayoutTree.firstFocusPath(children),
                path: `${field.scopedName}.${index}`,
                templateId: item.templateId,
                hasErrors: children.some(child => child.hasErrors),
                children
            };
        });
    }

    private static itemLabel(field: IObjectFieldVM, item: IObjectFieldItemVM, index: number) {
        if (item.templateId) {
            const template = field.availableTemplates.find(t => t.id === item.templateId);
            if (template) {
                return template.label;
            }
        }
        return `${field.label || "Item"} #${index + 1}`;
    }

    private static firstFocusPath(nodes: ILayoutTreeNode[]): string | null {
        for (const node of nodes) {
            if (node.focusPath) {
                return node.focusPath;
            }
        }
        return null;
    }

    private static fieldError(field: IFieldVM): string | undefined {
        if (field.validation.isValid === false) {
            return field.validation.message || "Invalid value.";
        }
        return undefined;
    }

    private static isShownInTree(field: IFieldVM): boolean {
        return field.visible && field.renderer !== "hidden" && field.name !== "_id";
    }

    private static isPassthrough(field: IFieldVM): field is IObjectFieldVM {
        return (
            LayoutTree.isObjectFieldVM(field) &&
            !field.isList &&
            field.visible &&
            field.renderer === "passthrough"
        );
    }

    private static isObjectFieldVM(field: IFieldVM): field is IObjectFieldVM {
        return field.type === "object";
    }
}
