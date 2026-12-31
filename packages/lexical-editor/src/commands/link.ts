import { createCommand } from "lexical";

/**
 * Opens the link form for the current selection. The content doesn't change until the form is saved.
 * Not handled (`dispatchCommand` returns `false`) when the editor has no `FloatingLinkEditorPlugin`.
 */
export const OPEN_LINK_FORM_COMMAND = createCommand<void>("OPEN_LINK_FORM_COMMAND");
