import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";

export const toSourceTree = (tree: NavigationMenuNode[]): NavigationMenuNode[] => {
    const result: NavigationMenuNode[] = [];
    for (const node of tree) {
        if (node.excludedFromSync) {
            continue;
        }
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
        result.push({ ...kept, children: toSourceTree(node.children) });
    }
    return result;
};
