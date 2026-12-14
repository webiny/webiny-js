import type { MenuNodeIssueCounts } from "./NodeIssueCounts.js";

export interface MenuAttentionInput {
    slugConflict: boolean;
    buildError: boolean;
    syncError: boolean;
    issues: MenuNodeIssueCounts;
    missingTranslation: number;
}

/** Whether a menu needs an editor's attention in the menu list. */
export class MenuAttention {
    /**
     * A menu needs attention on an identifier conflict, a build or sync error, any node issue in its
     * own build, or a missing translation. `needsTranslation` alone is normal copy work.
     */
    static isNeeded(input: MenuAttentionInput): boolean {
        const { issues } = input;
        return (
            input.slugConflict ||
            input.buildError ||
            input.syncError ||
            issues.broken > 0 ||
            issues.urlNotBuilt > 0 ||
            issues.unknownType > 0 ||
            issues.queryInvalid > 0 ||
            input.missingTranslation > 0
        );
    }
}
