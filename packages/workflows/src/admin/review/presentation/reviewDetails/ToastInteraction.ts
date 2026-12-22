export class ToastInteraction {
    static isIn(target: EventTarget | null): boolean {
        if (!(target instanceof Element)) {
            return false;
        }
        return target.closest("[data-sonner-toaster]") !== null;
    }
}
