import type { EditorNodeType } from "./abstractions.js";

export interface NodeTypeGroup {
    label: string;
    types: EditorNodeType[];
}

/** The node types of the editor, grouped for the type pickers. */
export class EditorNodeTypeGroups {
    public static readonly BASIC_GROUP = "Basic";
    public static readonly OTHER_APPS_GROUP = "Other apps";

    /**
     * Groups the server types by their `group`: "Basic" first, then the other groups in
     * their `listNodeTypes` order, then the ungrouped types under "Other apps". Types keep the server
     * order inside a group.
     */
    public static of(nodeTypes: EditorNodeType[]): NodeTypeGroup[] {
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
        const basic = groups.filter(group => group.label === EditorNodeTypeGroups.BASIC_GROUP);
        const others = groups.filter(group => group.label !== EditorNodeTypeGroups.BASIC_GROUP);
        const result = [...basic, ...others];
        if (ungrouped.length > 0) {
            result.push({ label: EditorNodeTypeGroups.OTHER_APPS_GROUP, types: ungrouped });
        }
        return result;
    }
}
