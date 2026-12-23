import type { MenuGroupBuildFailures } from "~/admin/domain/MenuBuildState.js";

export class GroupFailuresText {
    public static of(failures: MenuGroupBuildFailures): string {
        return `${failures.failed} of ${failures.total} languages failed`;
    }
}
