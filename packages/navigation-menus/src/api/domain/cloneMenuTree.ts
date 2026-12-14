import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";
import { nodeTextHash } from "./nodeTextHash.js";
import { toSourceTree } from "./sourceTree.js";
import { stripSyncFields } from "./stripSyncFields.js";

export interface CloneMenuTreeInput {
    sourceTree: NavigationMenuNode[];
    mapped: MappedNodeData;
    getType: NodeTypeLookup;
    translatableFieldIds: string[];
}

const needsTranslation = (node: NavigationMenuNode, input: CloneMenuTreeInput): boolean => {
    if (node.title) {
        return true;
    }
    const hasTranslatableField = input.translatableFieldIds.some(fieldId => {
        const value = node.extensions[fieldId];
        return value !== undefined && value !== null && value !== "";
    });
    if (hasTranslatableField) {
        return true;
    }
    if (node.overrides && Object.keys(node.overrides).length > 0) {
        return true;
    }
    const type = input.getType(node.type);
    return !!type && !type.languageAware && node.expandPlacement !== "inline";
};

export const cloneMenuNode = (
    node: NavigationMenuNode,
    input: CloneMenuTreeInput
): NavigationMenuNode => {
    const clone: NavigationMenuNode = {
        ...stripSyncFields(node),
        children: [],
        sourceNodeId: node.id,
        sourceTextHash: nodeTextHash(node, input.translatableFieldIds)
    };

    if (input.mapped.has(node.id)) {
        const data = input.mapped.get(node.id);
        if (data === null) {
            clone.missingTranslation = true;
        } else if (data) {
            clone.data = data;
        }
    }
    if (needsTranslation(node, input)) {
        clone.needsTranslation = true;
    }
    return clone;
};

const cloneNodes = (nodes: NavigationMenuNode[], input: CloneMenuTreeInput): NavigationMenuNode[] =>
    nodes.map(node => ({
        ...cloneMenuNode(node, input),
        children: cloneNodes(node.children, input)
    }));

export const cloneMenuTree = (input: CloneMenuTreeInput): NavigationMenuNode[] => {
    const sourceNodes = toSourceTree(input.sourceTree);
    return cloneNodes(sourceNodes, input);
};
