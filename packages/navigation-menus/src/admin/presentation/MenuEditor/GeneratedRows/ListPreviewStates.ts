import type { ListPreviewState } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { GeneratedRowsVm } from "./abstractions.js";

/** The preview state of each list node in the tree. */
export class ListPreviewStates {
    /**
     * Each list node's preview state: loading wins over failed, failed over loaded. A read that
     * answered with a query error is loaded (no rows, the query error tag).
     */
    public static of(
        vm: GeneratedRowsVm,
        formatTime: (iso: string) => string
    ): Record<string, ListPreviewState> {
        const ids = new Set([...Object.keys(vm.readAt), ...vm.failedIds, ...vm.loadingIds]);
        const states: Record<string, ListPreviewState> = {};
        for (const id of ids) {
            const readLabel = Object.hasOwn(vm.readAt, id) ? formatTime(vm.readAt[id]) : null;
            if (vm.loadingIds.includes(id)) {
                states[id] = { status: "loading", readLabel };
            } else if (vm.failedIds.includes(id)) {
                states[id] = { status: "failed", readLabel };
            } else {
                states[id] = { status: "loaded", readLabel };
            }
        }
        return states;
    }
}
