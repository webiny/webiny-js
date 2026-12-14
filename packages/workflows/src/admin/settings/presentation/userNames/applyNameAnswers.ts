import type { SettingsUserName } from "~/admin/settings/presentation/userNames/SettingsUserName.js";
import { mergeUserNames } from "~/admin/settings/presentation/userNames/mergeUserNames.js";
import type { UserNamesAnswer } from "./lookupUserNames.js";
import { isNotAuthorized } from "./isNotAuthorized.js";

export interface AppliedNameAnswers {
    names: Map<string, SettingsUserName>;
    // A chunk failed: the page shows the names banner.
    failed: boolean;
    // A chunk answered `NotAuthorized`: the page shows no access.
    noAccess: boolean;
}

// The known names plus the answers of a lookup, one `Result` per chunk (R321).
export const applyNameAnswers = (
    known: ReadonlyMap<string, SettingsUserName>,
    answers: UserNamesAnswer[]
): AppliedNameAnswers => {
    let names = new Map(known);
    let failed = false;
    for (const answer of answers) {
        if (answer.isOk()) {
            names = mergeUserNames(names, answer.value);
            continue;
        }
        if (isNotAuthorized(answer.error)) {
            return { names, failed, noAccess: true };
        }
        failed = true;
    }
    return { names, failed, noAccess: false };
};
