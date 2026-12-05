import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorNodeType } from "./abstractions.js";

/** Types the server lists are known; anything else is unknown (Decision 8). */
export const createNodeKinds = (nodeTypes: EditorNodeType[]): NodeKindResolver => {
    const byType = new Map(nodeTypes.map(nodeType => [nodeType.type, nodeType]));
    return {
        isKnown: type => byType.has(type),
        expands: type => byType.get(type)?.expands ?? false
    };
};
