import type { MenuGroupBuildFailures } from "~/admin/domain/MenuBuildState.js";

/** How many languages of a group's build failed, as "<failed> of <total> languages failed". */
export class GroupFailuresText {
    public static of(failures: MenuGroupBuildFailures): string {
        return `${failures.failed} of ${failures.total} languages failed`;
    }
}
