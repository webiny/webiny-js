import type { NavigationMenuNode } from "~/api/contracts/index.js";

export class MenuNodeSyncFields {
    static strip(node: NavigationMenuNode): NavigationMenuNode {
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
    }
}
