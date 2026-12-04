import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import type { NodeTypeLookup } from "./NodeTypeLookup.js";
import { nodeTextHash } from "./nodeTextHash.js";
import { toSourceTree } from "./sourceTree.js";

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
    const {
        sourceNodeId: _sourceNodeId,
        sourceTextHash: _sourceTextHash,
        sourceTitleBefore: _sourceTitleBefore,
        excludedFromSync: _excludedFromSync,
        needsTranslation: _needsTranslation,
        missingTranslation: _missingTranslation,
        changedBySync: _changedBySync,
        movedBySync: _movedBySync,
        ...kept
    } = node;

    const clone: NavigationMenuNode = {
        ...kept,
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

export const cloneMenuTree = (input: CloneMenuTreeInput): NavigationMenuNode[] =>
    cloneNodes(toSourceTree(input.sourceTree), input);
