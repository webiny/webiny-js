import type { SelectOptionDto } from "@webiny/admin-ui";
import { EditorNodeTypeGroups } from "~/admin/presentation/MenuEditor/EditorNodeTypeGroups.js";
import type { NodeTypeOption } from "./abstractions.js";

/** The node type options of the node form's type select. */
export class NodeTypeOptions {
    /** "Provided by <group>" for a type outside the basic group. */
    public static providedBy(options: NodeTypeOption[], type: string): string | undefined {
        const group = options.find(option => option.value === type)?.group;
        if (!group || group === EditorNodeTypeGroups.BASIC_GROUP) {
            return undefined;
        }
        return `Provided by ${group}`;
    }

    /** The options under one heading per group, in the order the groups first appear. */
    public static grouped(options: NodeTypeOption[]): SelectOptionDto[] {
        const groups: SelectOptionDto[] = [];
        for (const option of options) {
            const item: SelectOptionDto = { label: option.label, value: option.value };
            const group = groups.find(entry => entry.label === option.group);
            if (group) {
                group.options?.push(item);
            } else {
                groups.push({ label: option.group, options: [item] });
            }
        }
        return groups;
    }
}
