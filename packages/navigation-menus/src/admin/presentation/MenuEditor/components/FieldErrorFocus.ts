const ENABLED_FOCUS_SELECTOR =
    "input:not(:disabled),textarea:not(:disabled),[role=combobox]:not([disabled]):not([aria-disabled=true])";
const ROW_ERROR_FOCUS_SELECTOR =
    "[data-row-error] input:not(:disabled),[data-row-error] textarea:not(:disabled),[data-row-error] [role=combobox]:not([disabled]):not([aria-disabled=true])";
const FIELD_SELECTOR = "[data-node-field]";

export class FieldErrorFocus {
    public constructor(private readonly container: HTMLElement) {}

    public focus(issueKeys: string[]): boolean {
        const wrappers = this.container.querySelectorAll<HTMLElement>(FIELD_SELECTOR);
        for (const wrapper of wrappers) {
            const key = wrapper.dataset.nodeField ?? "";
            if (!issueKeys.includes(key)) {
                continue;
            }
            const rowControl = wrapper.querySelector<HTMLElement>(ROW_ERROR_FOCUS_SELECTOR);
            const control =
                rowControl ?? wrapper.querySelector<HTMLElement>(ENABLED_FOCUS_SELECTOR);
            if (control) {
                control.focus();
                return true;
            }
        }
        return false;
    }
}
