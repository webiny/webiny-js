import type { ListPreviewState } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { GeneratedRowsVm } from "./abstractions.js";

export class ListPreviewStates {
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
