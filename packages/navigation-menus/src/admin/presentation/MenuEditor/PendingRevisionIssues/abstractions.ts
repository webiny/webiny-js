import { createAbstraction } from "@webiny/feature/admin";
import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";

export interface IPendingRevisionIssues {
    put(revisionId: string, issues: NavigationMenuValidationIssue[]): void;
    take(revisionId: string): NavigationMenuValidationIssue[] | null;
    clear(): void;
}

export const PendingRevisionIssues = createAbstraction<IPendingRevisionIssues>(
    "NavigationMenus/PendingRevisionIssues"
);

export namespace PendingRevisionIssues {
    export type Interface = IPendingRevisionIssues;
}
