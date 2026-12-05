import type { EditorNodeType } from "./abstractions.js";

/** The server group listed first (Decision 20). */
export const BASIC_GROUP = "Basic";
/** Where the types without a server group go (Decision 20). */
export const OTHER_APPS_GROUP = "Other apps";

export interface NodeTypeGroup {
    label: string;
    types: EditorNodeType[];
}

/**
 * Groups the server types by their `group` (Decision 20): "Basic" first, then the other groups in
 * their `listNodeTypes` order, then the ungrouped types under "Other apps". Types keep the server
 * order inside a group.
 */
export const groupNodeTypes = (nodeTypes: EditorNodeType[]): NodeTypeGroup[] => {
    const groups: NodeTypeGroup[] = [];
    const ungrouped: EditorNodeType[] = [];
    for (const nodeType of nodeTypes) {
        if (!nodeType.group) {
            ungrouped.push(nodeType);
            continue;
        }
        const group = groups.find(item => item.label === nodeType.group);
        if (group) {
            group.types.push(nodeType);
        } else {
            groups.push({ label: nodeType.group, types: [nodeType] });
        }
    }
    const basic = groups.filter(group => group.label === BASIC_GROUP);
    const others = groups.filter(group => group.label !== BASIC_GROUP);
    const result = [...basic, ...others];
    if (ungrouped.length > 0) {
        result.push({ label: OTHER_APPS_GROUP, types: ungrouped });
    }
    return result;
};
