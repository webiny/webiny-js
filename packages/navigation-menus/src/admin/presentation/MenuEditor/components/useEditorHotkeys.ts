import { useEffect } from "react";
import type { IMenuEditorPresenter } from "../abstractions.js";

export interface EditorHotkeysInput {
    presenter: IMenuEditorPresenter;
}

const isSaveKey = (event: KeyboardEvent): boolean =>
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey &&
    // `code` is the physical key, so a non-Latin layout (Cyrillic, Greek) saves too.
    (event.key.toLowerCase() === "s" || event.code === "KeyS");

/**
 * `mod+s` saves (Decision 10). Its own `keydown` listener on `window`, not `useHotkeys`: that runs
 * only the highest layer, so the admin command palette's layer (`zIndex` 90) neither blocks it nor
 * is blocked by it. The browser's save dialog is always prevented; the open state is read at
 * event time, so a dialog, the build details or the revisions drawer opening applies at once.
 * Read-only and saving are refused by `save()` itself.
 */
export const useEditorHotkeys = ({ presenter }: EditorHotkeysInput): void => {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent): void => {
            if (!isSaveKey(event)) {
                return;
            }
            event.preventDefault();
            if (
                presenter.vm.dialog ||
                presenter.build.vm.detailsOpen ||
                presenter.revisions.vm.open
            ) {
                return;
            }
            void presenter.save();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [presenter]);
};
