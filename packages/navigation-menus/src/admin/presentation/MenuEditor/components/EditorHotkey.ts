import type { FlaggedDirection } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";

// Typing, and the popups that own their keys (a dialog, a drawer, an open menu).
const KEY_OWNERS =
    "input, textarea, select, [contenteditable], [role='dialog'], [role='menu'], [role='listbox'], [role='combobox'], [role='option'], [role='textbox']";

/** The editor's own keys in a `keydown` event. */
export class EditorHotkey {
    public static isSave(event: KeyboardEvent): boolean {
        return (
            (event.ctrlKey || event.metaKey) &&
            !event.altKey &&
            !event.shiftKey &&
            // `code` is the physical key, so a non-Latin layout (Cyrillic, Greek) saves too.
            (event.key.toLowerCase() === "s" || event.code === "KeyS")
        );
    }

    /** `j` walks to the next flagged node, Shift+`j` to the previous one; null for any other key. */
    public static flaggedDirection(event: KeyboardEvent): FlaggedDirection | null {
        if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) {
            return null;
        }
        // `code` is the physical key, so a non-Latin layout walks too.
        if (event.key.toLowerCase() !== "j" && event.code !== "KeyJ") {
            return null;
        }
        if (event.target instanceof Element && event.target.closest(KEY_OWNERS)) {
            return null;
        }
        return event.shiftKey ? "previous" : "next";
    }
}
