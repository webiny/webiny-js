import type { NavigationMenuNode } from "~/api/contracts/index.js";

/**
 * Returns a copy of one node without its language-copy sync fields. Children are left as they are.
 */
export const stripSyncFields = (node: NavigationMenuNode): NavigationMenuNode => {
    const {
        sourceNodeId: _sourceNodeId,
        sourceTextHash: _sourceTextHash,
        sourceTitleBefore: _sourceTitleBefore,
        excludedFromSync: _excludedFromSync,
        restorePending: _restorePending,
        needsTranslation: _needsTranslation,
        missingTranslation: _missingTranslation,
        changedBySync: _changedBySync,
        movedBySync: _movedBySync,
        ...kept
    } = node;
    return kept;
};
