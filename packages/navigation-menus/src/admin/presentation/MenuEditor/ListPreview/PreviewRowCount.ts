import type { ListPreviewVm } from "./abstractions.js";

/** The count of matching rows under the preview widget. */
export class PreviewRowCount {
    /** The answer has rows to count: none of the other states applies. */
    public static shown(vm: ListPreviewVm): boolean {
        return (
            !vm.loading &&
            !vm.failed &&
            vm.notReady === null &&
            vm.issues.length === 0 &&
            vm.queryError === null
        );
    }

    public static text(vm: ListPreviewVm): string {
        if (vm.total === null) {
            return `${vm.shown} matching · read only`;
        }
        return `${vm.shown} of ${vm.total} matching · read only`;
    }
}
