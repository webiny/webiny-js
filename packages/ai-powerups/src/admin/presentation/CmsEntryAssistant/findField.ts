import { LayoutTree } from "@webiny/app-admin";
import type { FormModel } from "@webiny/app-admin";
import type { ILayoutTreeNode } from "@webiny/app-admin";

const findNode = (nodes: ILayoutTreeNode[], path: string): ILayoutTreeNode | undefined => {
    for (const node of nodes) {
        if (node.path === path) {
            return node;
        }
        const found = findNode(node.children, path);
        if (found) {
            return found;
        }
    }
    return undefined;
};

// Says which list ran out of items when that is why the path names nothing.
const notFoundMessage = (tree: ILayoutTreeNode[], path: string): string => {
    const parts = path.split(".");
    for (let i = parts.length - 1; i > 0; i--) {
        const prefix = parts.slice(0, i).join(".");
        const node = findNode(tree, prefix);
        if (node?.kind === "list") {
            const count = node.children.length;
            return `"${prefix}" has no item ${parts[i]}. It has ${count} items.`;
        }
        if (node) {
            break;
        }
    }
    return `There is no field "${path}" in this entry.`;
};

/**
 * The field at a path such as `title`, `seo.metaTitle` or `content.2.heading`, looked up in the
 * tree the Layout panel shows (`LayoutTree`), so the assistant and the panel agree on which
 * fields there are and what their paths are. Throws with the reason when there is none.
 */
export const findField = (form: FormModel.FormVM, path: string): FormModel.FieldVM => {
    const tree = LayoutTree.fromForm(form).nodes;
    const node = findNode(tree, path);
    if (node?.field) {
        return node.field;
    }
    const message = notFoundMessage(tree, path);
    throw new Error(message);
};
