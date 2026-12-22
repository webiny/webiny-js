import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { KeptFormState } from "./KeptFormState.js";

export interface NodeDataFormProps {
    node: EditorNode;
    data: Record<string, unknown>;
    /**
     * Stable: the same function on every render, so effects may list it. It writes to the selected
     * node; it is not bound to the node it was first handed for. A form of a link type passes the
     * picked target's title as `targetTitle`, which is stored with the data; new data without one
     * clears the stored title.
     */
    onChange: (data: Record<string, unknown>, targetTitle?: string | null) => void;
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
     * The picked target's title, for the inherited title placeholder; it also labels the node in
     * this session. Not stored: a pick must pass the title to `onChange` too. Call it on mount and
     * on every pick, with `null` when nothing is picked or the read fails. Stable for one node.
     */
    onTargetTitle: (title: string | null) => void;
    /**
     * A language's name, or its code when the name is unknown. For text that names a language, such
     * as a picked target's language. Stable for one menu.
     */
    languageLabel: (code: string | null) => string;
    /**
     * Keeps what the form holds outside `data` (for example a condition row without its value)
     * while the node is not selected; `null` when there is nothing to keep. Its `unfinished` keys
     * block Save and are focused. Unmounting keeps the last call. Stable for one node.
     */
    onKeep: (state: KeptFormState | null) => void;
    /** The `state` this node's form last kept, `null` when none. Read it on mount. */
    kept: unknown;
    /** A save refused this node: the form shows its errors for what it kept as soon as it mounts. */
    showUnfinished: boolean;
    /** A new number on every save, so the form can show its own errors for what it reported. */
    saveAttempt: number;
}
