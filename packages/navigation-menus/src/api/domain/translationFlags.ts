import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";

export interface TranslationFlagCounts {
    nodes: number;
    translated: number;
    needsTranslation: number;
    missingTranslation: number;
}

export const countTranslationFlags = (tree: NavigationMenuNode[]): TranslationFlagCounts => {
    const counts: TranslationFlagCounts = {
        nodes: 0,
        translated: 0,
        needsTranslation: 0,
        missingTranslation: 0
    };
    const walk = (nodes: NavigationMenuNode[]) => {
        for (const node of nodes) {
            if (node.excludedFromSync) {
                continue;
            }
            counts.nodes++;
            if (!node.needsTranslation && !node.missingTranslation) {
                counts.translated++;
            }
            if (node.needsTranslation) {
                counts.needsTranslation++;
            }
            if (node.missingTranslation) {
                counts.missingTranslation++;
            }
            walk(node.children);
        }
    };
    walk(tree);
    return counts;
};
