import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

export interface NodeDataFormProps {
    node: EditorNode;
    data: Record<string, unknown>;
    /**
     * Stable: the same function on every render, so effects may list it. It writes to the selected
     * node; it is not bound to the node it was first handed for.
     */
    onChange: (data: Record<string, unknown>) => void;
    /**
     * Data path (for example "url") to message, from server issues.
     */
    errors: Record<string, string>;
    readOnly: boolean;
    /**
     * The menu revision's language, `null` for a menu without one. A form that picks targets may
     * search in it and mark a target of another language.
     */
    language: string | null;
    /**
     * The picked target's title, for the inherited title placeholder (not stored). Call it on
     * mount and on every pick, with `null` when nothing is picked or the read fails. Stable for
     * one node.
     */
    onTargetTitle: (title: string | null) => void;
    /**
     * A language's name, or its code when the name is unknown. For text that names a language, such
     * as a picked target's language. Stable for one menu.
     */
    languageLabel: (code: string | null) => string;
    /**
     * The data keys (for example `["where"]`) that are not ready to save, `[]` once they are; Save
     * then refuses and focuses them. Call it with `[]` on unmount. Stable.
     */
    onUnfinished: (keys: string[]) => void;
    /** A new number on every save, so the form can show its own errors for what it reported. */
    saveAttempt: number;
}
