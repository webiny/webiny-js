import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";
import { PendingRevisionIssues as Abstraction } from "./abstractions.js";
import type { IPendingRevisionIssues } from "./abstractions.js";

interface PendingEntry {
    revisionId: string;
    issues: NavigationMenuValidationIssue[];
}

class PendingRevisionIssuesImpl implements IPendingRevisionIssues {
    private entry: PendingEntry | null = null;

    put(revisionId: string, issues: NavigationMenuValidationIssue[]): void {
        this.entry = { revisionId, issues };
    }

    take(revisionId: string): NavigationMenuValidationIssue[] | null {
        const entry = this.entry;
        this.entry = null;
        if (entry === null || entry.revisionId !== revisionId) {
            return null;
        }
        return entry.issues;
    }

    clear(): void {
        this.entry = null;
    }
}

export const PendingRevisionIssues = Abstraction.createImplementation({
    implementation: PendingRevisionIssuesImpl,
    dependencies: []
});
