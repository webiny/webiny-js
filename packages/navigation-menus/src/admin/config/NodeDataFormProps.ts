import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";

export interface NodeDataFormProps {
    node: EditorNode;
    data: Record<string, unknown>;
    onChange: (data: Record<string, unknown>) => void;
    /**
     * Data path (for example "url") to message, from server issues.
     */
    errors: Record<string, string>;
    readOnly: boolean;
}
