import type { RefObject } from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { useLayoutEffect } from "react";
import type { MenuEditorPresenter } from "../abstractions.js";
import { FieldErrorFocus } from "./FieldErrorFocus.js";

// The DOM changes after which an open request is tried again: a field rendered or enabled.
const FOCUS_RETRY_OPTIONS: MutationObserverInit = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "aria-disabled"]
};

export interface UseFieldErrorFocusParams {
    presenter: MenuEditorPresenter.Interface;
    /** The node form's fields. */
    fields: RefObject<HTMLDivElement | null>;
    /** The node the form shows. */
    nodeId: string | null;
}

/**
 * The DOM side of `presenter.nodeFormFocus`: the first wrapper with an issue, in DOM order, takes
 * the focus of an open request, again on each DOM change until it does. A click or a focus change
 * anywhere after the first try ends the request.
 */
export const useFieldErrorFocus = ({
    presenter,
    fields,
    nodeId
}: UseFieldErrorFocusParams): void => {
    const focus = presenter.nodeFormFocus;
    const token = focus.focusRequest?.token ?? null;
    const focusPending = useCallback(() => {
        const container = fields.current;
        if (!focus.focusTried || !container) {
            return;
        }
        if (presenter.vm.readOnly) {
            focus.focusHandled();
            return;
        }
        const fieldFocus = new FieldErrorFocus(container);
        if (fieldFocus.focus(presenter.nodeForm.vm.issueKeys)) {
            focus.focusHandled();
        }
    }, [presenter, focus, fields]);
    useLayoutEffect(() => {
        if (token === null) {
            return;
        }
        focus.nodeShown(nodeId);
        focus.focusTaken();
        focusPending();
    }, [focus, token, nodeId, focusPending]);
    useEffect(() => {
        focus.nodeShown(nodeId);
        const container = fields.current;
        if (!container) {
            return;
        }
        const retry = new MutationObserver(() => focusPending());
        retry.observe(container, FOCUS_RETRY_OPTIONS);
        const drop = (): void => {
            focus.focusInterrupted();
        };
        document.addEventListener("focusin", drop, true);
        document.addEventListener("mousedown", drop, true);
        return () => {
            retry.disconnect();
            document.removeEventListener("focusin", drop, true);
            document.removeEventListener("mousedown", drop, true);
        };
    }, [focus, fields, nodeId, focusPending]);
};
