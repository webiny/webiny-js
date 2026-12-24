import type { MenuNodeIssueCounts } from "./NodeIssueCounts.js";

export interface MenuAttentionInput {
    slugConflict: boolean;
    buildError: boolean;
    syncError: boolean;
    issues: MenuNodeIssueCounts;
    missingTranslation: number;
}

export class MenuAttention {
    // `needsTranslation` alone is normal copy work.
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
