import { createAbstraction } from "@webiny/feature/admin";
import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";

/** The validation issues of a revision that failed to publish, kept until that revision opens. */
export interface IPendingRevisionIssues {
    /** Replaces any entry kept before. */
    put(revisionId: string, issues: NavigationMenuValidationIssue[]): void;
    /** The issues when the entry is of this revision, else null; the entry goes either way. */
    take(revisionId: string): NavigationMenuValidationIssue[] | null;
    clear(): void;
}

export const PendingRevisionIssues = createAbstraction<IPendingRevisionIssues>(
    "NavigationMenus/PendingRevisionIssues"
);

export namespace PendingRevisionIssues {
    export type Interface = IPendingRevisionIssues;
}
