// The enabled controls a rejected save can focus.
const ENABLED_FOCUS_SELECTOR =
    "input:not(:disabled),textarea:not(:disabled),[role=combobox]:not([disabled]):not([aria-disabled=true])";
// The enabled controls of a condition row in error, tried first inside a field wrapper.
const ROW_ERROR_FOCUS_SELECTOR =
    "[data-row-error] input:not(:disabled),[data-row-error] textarea:not(:disabled),[data-row-error] [role=combobox]:not([disabled]):not([aria-disabled=true])";
// The field wrappers a rejected save looks in, in DOM order; the value is the key.
const FIELD_SELECTOR = "[data-node-field]";

/** The node form's fields, focused on their first error after a rejected save. */
export class FieldErrorFocus {
    public constructor(private readonly container: HTMLElement) {}

    /**
     * The first wrapper with an issue, in DOM order, that has an enabled control takes the focus:
     * a condition row in error first, else its first control. False when nothing took it.
     */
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
