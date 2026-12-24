import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { KeptFormState } from "./KeptFormState.js";

export interface NodeDataFormProps {
    node: EditorNode;
    data: Record<string, unknown>;
    // Stable across renders. Writes to the selected node, not the node it was first handed for.
    onChange: (data: Record<string, unknown>, targetTitle?: string | null) => void;
    errors: Record<string, string>;
    readOnly: boolean;
    language: string | null;
    /*
     * Not stored: pass it to `onChange` too. Call on mount and every pick, `null` if none. Stable
     * per node.
     */
    onTargetTitle: (title: string | null) => void;
    // Stable for one menu.
    languageLabel: (code: string | null) => string;
    // Unmounting keeps the last call. Its `unfinished` keys block Save. Stable for one node.
    onKeep: (state: KeptFormState | null) => void;
    kept: unknown;
    // A save refused this node: show the errors for what was kept as soon as the form mounts.
    showUnfinished: boolean;
    saveAttempt: number;
}
