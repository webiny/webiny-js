import { useEffect } from "react";
import type { MenuEditorPresenter } from "~/admin/presentation/MenuEditor/abstractions.js";
import { EditorHotkey } from "./EditorHotkey.js";

export interface EditorHotkeysInput {
    presenter: MenuEditorPresenter.Interface;
}

/*
 * An own `keydown` listener on `window`, not `useHotkeys`: that runs only the highest layer, so the
 * admin command palette's layer (`zIndex` 90) neither blocks it nor is blocked by it. The open
 * state is read at event time, so a dialog or a drawer opening applies at once.
 */
export const useEditorHotkeys = ({ presenter }: EditorHotkeysInput): void => {
    useEffect(() => {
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
