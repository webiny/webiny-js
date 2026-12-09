import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

export interface NodeDataFormProps {
    node: EditorNode;
    data: Record<string, unknown>;
    /** Stable for one node: the same function on every render, so effects may list it. */
    onChange: (data: Record<string, unknown>) => void;
    /**
     * Data path (for example "url") to message, from server issues.
     */
    errors: Record<string, string>;
    readOnly: boolean;
    /**
     * The picked target's title, for the inherited title placeholder (not stored). Call it on
     * mount and on every pick, with `null` when nothing is picked or the read fails. Stable for
     * one node, like `onChange`.
     */
    onTargetTitle: (title: string | null) => void;
}
