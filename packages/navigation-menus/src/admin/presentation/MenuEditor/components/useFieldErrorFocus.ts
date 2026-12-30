import type { RefObject } from "react";
import { useCallback } from "react";
import { useEffect } from "react";
import { useLayoutEffect } from "react";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { FieldErrorFocus } from "./FieldErrorFocus.js";

const FOCUS_RETRY_OPTIONS: MutationObserverInit = {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "aria-disabled"]
};

export interface UseFieldErrorFocusParams {
    presenter: MenuEditorPresenter.Interface;
    fields: RefObject<HTMLDivElement | null>;
    nodeId: string | null;
}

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
        focus.focusAttempted();
        focusPending();
    }, [focus, token, nodeId, focusPending]);
    useEffect(() => {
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
