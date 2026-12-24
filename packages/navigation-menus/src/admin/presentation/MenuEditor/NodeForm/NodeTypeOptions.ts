import type { SelectOptionDto } from "@webiny/admin-ui";
import { EditorNodeTypeGroups } from "~/admin/presentation/MenuEditor/EditorNodeTypeGroups.js";
import type { NodeTypeOption } from "./abstractions.js";

export class NodeTypeOptions {
    public static providedBy(options: NodeTypeOption[], type: string): string | undefined {
        const group = options.find(option => option.value === type)?.group;
        if (!group || group === EditorNodeTypeGroups.BASIC_GROUP) {
            return undefined;
        }
        return `Provided by ${group}`;
    }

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
