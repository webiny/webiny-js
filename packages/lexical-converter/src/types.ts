import type { CreateEditorArgs } from "lexical";
import type { LexicalNode } from "lexical";

export type NodeMapper = (node: LexicalNode) => LexicalNode;

export interface ParserConfigurationOptions {
    editorConfig?: Pick<CreateEditorArgs, "nodes" | "theme">;
    nodeMapper?: NodeMapper;
}
