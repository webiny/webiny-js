import type {
    IFieldVM,
    IFormVM,
    IObjectFieldItemVM,
    IObjectFieldVM,
    ITabsNodeVM,
    LayoutNodeVM
} from "../abstractions.js";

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
    children: ILayoutTreeNode[];
}

const isObjectFieldVM = (field: IFieldVM): field is IObjectFieldVM => {
    return field.type === "object";
};

const isShownInTree = (field: IFieldVM): boolean => {
    return field.visible && field.renderer !== "hidden" && field.name !== "_id";
};

const joinPath = (prefix: string, name: string): string => {
    return prefix ? `${prefix}.${name}` : name;
};

const firstFocusPath = (nodes: ILayoutTreeNode[]): string | null => {
    for (const node of nodes) {
        if (node.focusPath) {
            return node.focusPath;
        }
    }
    return null;
};

const fieldError = (field: IFieldVM): string | undefined => {
    if (field.validation.isValid === false) {
        return field.validation.message || "Invalid value.";
    }
    return undefined;
};

/**
 * Walks the resolved layout of a form and returns the tree the entry editor's Layout panel shows.
 *
 * Paths are built while walking instead of read from `qualifiedName`, because the children of a
 * list item keep a `qualifiedName` without the item index, and focusing needs the index.
 */
export const buildLayoutTree = (form: IFormVM): ILayoutTreeNode[] => {
    return walkLayout(form.layout, "", "");
};

const walkLayout = (layout: LayoutNodeVM[], path: string, idPrefix: string): ILayoutTreeNode[] => {
    const nodes: ILayoutTreeNode[] = [];

    layout.forEach((layoutNode, index) => {
        switch (layoutNode.type) {
            case "row":
                for (const field of layoutNode.fields) {
                    if (isShownInTree(field)) {
                        nodes.push(fieldNode(field, path, idPrefix));
                    }
                }
                break;
            case "tabs":
                nodes.push(...tabNodes(layoutNode, path, `${idPrefix}tabs${index}:`));
                break;
            default:
                // Separators, alerts and elements hold no fields.
                break;
        }
    });

    return nodes;
};

const tabNodes = (tabs: ITabsNodeVM, path: string, idPrefix: string): ILayoutTreeNode[] => {
    return tabs.tabs
        .filter(tab => !tab.disabled)
        .map(tab => {
            const children = walkLayout(tab.layout, path, `${idPrefix}${tab.id}:`);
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
};

const fieldNode = (field: IFieldVM, parentPath: string, idPrefix: string): ILayoutTreeNode => {
    const path = joinPath(parentPath, field.name);
    const id = `${idPrefix}${path}`;
    const error = fieldError(field);
    const label = field.label || field.name;

    if (!isObjectFieldVM(field)) {
        return {
            id,
            kind: "field",
            label,
            fieldType: field.type,
            focusPath: path,
            path,
            field,
            error,
            hasErrors: !!error,
            children: []
        };
    }

    const children = field.isList
        ? listItemNodes(field, path, id)
        : singleObjectChildren(field, path, id);

    return {
        id,
        kind: field.isList ? "list" : "object",
        label,
        fieldType: field.type,
        isTemplated: field.isTemplated,
        focusPath: firstFocusPath(children) ?? path,
        path,
        field,
        error,
        hasErrors: !!error || children.some(child => child.hasErrors),
        children
    };
};

const singleObjectChildren = (
    field: IObjectFieldVM,
    path: string,
    id: string
): ILayoutTreeNode[] => {
    const children = walkLayout(field.layout, path, `${id}:`);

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
            focusPath: firstFocusPath(children),
            hasErrors: children.some(child => child.hasErrors),
            children
        }
    ];
};

const listItemNodes = (field: IObjectFieldVM, path: string, id: string): ILayoutTreeNode[] => {
    return field.items.map((item, index) => {
        const itemPath = `${path}.${index}`;
        const children = walkLayout(item.layout, itemPath, `${id}:${item.key}:`);
        return {
            id: `${id}:${item.key}`,
            kind: "item",
            label: itemLabel(field, item, index),
            focusPath: firstFocusPath(children),
            path: itemPath,
            templateId: item.templateId,
            hasErrors: children.some(child => child.hasErrors),
            children
        };
    });
};

const itemLabel = (field: IObjectFieldVM, item: IObjectFieldItemVM, index: number): string => {
    if (item.templateId) {
        const template = field.availableTemplates.find(t => t.id === item.templateId);
        if (template) {
            return template.label;
        }
    }
    return `${field.label || "Item"} #${index + 1}`;
};
