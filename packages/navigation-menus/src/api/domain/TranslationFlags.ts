import type { NavigationMenuNode } from "~/api/contracts/index.js";

export interface TranslationFlagCounts {
    nodes: number;
    translated: number;
    needsTranslation: number;
    missingTranslation: number;
}

/** The translation flags of a copy's nodes; tombstones and their subtrees are not counted. */
export class TranslationFlags {
    static count(tree: NavigationMenuNode[]): TranslationFlagCounts {
        const counts: TranslationFlagCounts = {
            nodes: 0,
            translated: 0,
            needsTranslation: 0,
            missingTranslation: 0
        };
        TranslationFlags.countLevel(tree, counts);
        return counts;
    }

    private static countLevel(nodes: NavigationMenuNode[], counts: TranslationFlagCounts): void {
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
            TranslationFlags.countLevel(node.children, counts);
        }
    }
}
