import type { NavigationMenuValidationIssue } from "~/admin/domain/errors.js";
import { SettingsScopeId } from "~/admin/domain/settings/SettingsScopeId.js";

const GLOBAL_PREFIX = "global.";
const LANGUAGES_PREFIX = "languages.";

interface IssueTarget {
    scopeId: string;
    key: string;
}

/**
 * The issues of a refused settings save: `global.<key>` and `languages.<code>.<key>` belong to a
 * row of a scope; `global`, `languages`, `languages.<code>` and any other path are general.
 */
export class SettingsSaveIssues {
    readonly errors: Record<string, Record<string, string>> = {};
    readonly general: string[] = [];

    private constructor(issues: NavigationMenuValidationIssue[]) {
        for (const issue of issues) {
            const target = SettingsSaveIssues.targetOf(issue.path);
            if (!target) {
                this.general.push(issue.message);
                continue;
            }
            const byKey = this.errors[target.scopeId] ?? {};
            // The first message of a row wins.
            if (!Object.hasOwn(byKey, target.key)) {
                byKey[target.key] = issue.message;
            }
            this.errors[target.scopeId] = byKey;
        }
    }

    static from(issues: NavigationMenuValidationIssue[]): SettingsSaveIssues {
        return new SettingsSaveIssues(issues);
    }

    private static targetOf(path: string): IssueTarget | null {
        if (path.startsWith(GLOBAL_PREFIX) && path.length > GLOBAL_PREFIX.length) {
            return { scopeId: SettingsScopeId.GLOBAL, key: path.slice(GLOBAL_PREFIX.length) };
        }
        if (!path.startsWith(LANGUAGES_PREFIX)) {
            return null;
        }
        const rest = path.slice(LANGUAGES_PREFIX.length);
        const dot = rest.indexOf(".");
        if (dot <= 0 || dot === rest.length - 1) {
            return null;
        }
        return { scopeId: SettingsScopeId.language(rest.slice(0, dot)), key: rest.slice(dot + 1) };
    }
}
