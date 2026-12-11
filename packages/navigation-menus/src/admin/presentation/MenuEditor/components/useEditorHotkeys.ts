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

// Typing, and the popups that own their keys (a dialog, a drawer, an open menu).
const KEY_OWNERS =
    "input, textarea, select, [contenteditable], [role='dialog'], [role='menu'], [role='listbox'], [role='combobox'], [role='option'], [role='textbox']";

const isNextFlaggedKey = (event: KeyboardEvent): boolean => {
    if (
        event.shiftKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.defaultPrevented
    ) {
        return false;
    }
    // `code` is the physical key, so a non-Latin layout walks too.
    if (event.key.toLowerCase() !== "j" && event.code !== "KeyJ") {
        return false;
    }
    return !(event.target instanceof Element && event.target.closest(KEY_OWNERS));
};

/**
 * `mod+s` saves (Decision 10). Its own `keydown` listener on `window`, not `useHotkeys`: that runs
 * only the highest layer, so the admin command palette's layer (`zIndex` 90) neither blocks it nor
 * is blocked by it. The browser's save dialog is always prevented; the open state is read at
 * event time, so a dialog, the build details or the revisions drawer opening applies at once.
 * Read-only and saving are refused by `save()` itself; while saving, the key is only prevented
 * (also with a drawer open) and `j` does nothing. `j` selects the next flagged node of a copy
 * (7f Decision 5): not with a modifier, while typing, inside a dialog or a menu, after another
 * handler took the key, with a dialog or the menu settings or language copies drawer open, or in an
 * editor that is not a copy's.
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
            if (isNextFlaggedKey(event)) {
                if (saving) {
                    return;
                }
                // The menu settings and language copies drawers own the page while open.
                const drawerOpen =
                    presenter.menuSettings.vm.open || presenter.languageCopies.vm.open;
                if (!isBlocked() && !drawerOpen && presenter.copyEditor.vm.active) {
                    presenter.copyEditor.selectFlagged("next");
                }
                return;
            }
            if (!isSaveKey(event)) {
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
