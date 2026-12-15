import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodeType } from "./abstractions.js";

/** Which node types the editor knows and which of them expand. */
export class EditorNodeKindResolver {
    public static of(nodeTypes: EditorNodeType[]): NodeKindResolver {
        const byTypeEntries = nodeTypes.map((nodeType): [string, EditorNodeType] => [
            nodeType.type,
            nodeType
        ]);
        const byType = new Map(byTypeEntries);
        return {
            isKnown: type => byType.has(type),
            expands: type => byType.get(type)?.expands ?? false
        };
    }
}
