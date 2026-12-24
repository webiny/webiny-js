import type { ListPreviewVm } from "./abstractions.js";

export class PreviewRowCount {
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
