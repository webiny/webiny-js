import { useEffect } from "react";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { EditorHotkey } from "./EditorHotkey.js";

export interface EditorHotkeysInput {
    presenter: MenuEditorPresenter.Interface;
}

/**
 * `mod+s` saves. Its own `keydown` listener on `window`, not `useHotkeys`: that runs
 * only the highest layer, so the admin command palette's layer (`zIndex` 90) neither blocks it nor
 * is blocked by it. The browser's save dialog is always prevented; the open state is read at
 * event time, so a dialog, the build details or the revisions drawer opening applies at once.
 * Read-only and saving are refused by `save()` itself; while saving, the key is only prevented
 * (also with a drawer open) and `j` does nothing. `j` selects the next flagged node and Shift+`j`
 * the previous one, in a copy and in an original: not with Ctrl, Meta or Alt,
 * while typing, inside a dialog or a menu, after another handler took the key, with a dialog or the
 * menu settings or language copies drawer open, or outside review mode (a revision view).
 */
export const useEditorHotkeys = ({ presenter }: EditorHotkeysInput): void => {
    useEffect(() => {
        // A dialog, the build details or the revisions drawer is open.
        const isBlocked = (): boolean =>
            Boolean(
                presenter.vm.dialog || presenter.build.vm.detailsOpen || presenter.revisions.vm.open
            );
        const onKeyDown = (event: KeyboardEvent): void => {
            // A write blocks the editor, drawers included (they portal out of the inert content).
            const saving = presenter.vm.savingText !== null;
            const direction = EditorHotkey.flaggedDirection(event);
            if (direction !== null) {
                if (saving) {
                    return;
                }
                // The menu settings and language copies drawers own the page while open.
                const drawerOpen =
                    presenter.menuSettings.vm.open || presenter.languageCopies.vm.open;
                if (!isBlocked() && !drawerOpen && presenter.copyEditor.vm.reviewActive) {
                    presenter.copyEditor.selectFlagged(direction);
                }
                return;
            }
            if (!EditorHotkey.isSave(event)) {
                return;
            }
            event.preventDefault();
            if (saving || isBlocked()) {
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
