import type { WorkflowUserList } from "~/editor/domain/types.js";
import type { ExclusionUserName } from "~/settings/presentation/exclusionsPage/ExclusionsSource.js";
import { mergeUserNames } from "~/settings/presentation/exclusionsPage/mergeUserNames.js";
import { isNotAuthorized } from "./isNotAuthorized.js";

export interface AppliedNameAnswers {
    names: Map<string, ExclusionUserName>;
    // A chunk failed: the page shows the names banner.
    failed: boolean;
    // A chunk answered `NotAuthorized`: the page shows no access.
    noAccess: boolean;
}

// The known names plus the settled answers of a lookup (R321).
export const applyNameAnswers = (
    known: ReadonlyMap<string, ExclusionUserName>,
    answers: PromiseSettledResult<WorkflowUserList>[]
): AppliedNameAnswers => {
    let names = new Map(known);
    let failed = false;
    for (const answer of answers) {
        if (answer.status === "fulfilled") {
            names = mergeUserNames(names, answer.value);
            continue;
        }
        if (isNotAuthorized(answer.reason)) {
            return { names, failed, noAccess: true };
        }
        failed = true;
    }
    return { names, failed, noAccess: false };
};
