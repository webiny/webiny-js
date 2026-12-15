import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Select } from "@webiny/admin-ui";
import type { SelectOptionDto } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import type { NodeTypeOption } from "../NodeForm/abstractions.js";
import { EditorNodeTypeGroups } from "../EditorNodeTypeGroups.js";
import type { NodeFormProps } from "./NodeFormProps.js";

const providedBy = (options: NodeTypeOption[], type: string): string | undefined => {
    const group = options.find(option => option.value === type)?.group;
    return group && group !== EditorNodeTypeGroups.BASIC_GROUP ? `Provided by ${group}` : undefined;
};

const groupOptions = (options: NodeTypeOption[]): SelectOptionDto[] => {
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
};

export const TypeSelect = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => (
    <Select
        label={"Node type"}
        displayResetAction={false}
        value={node.type}
        options={groupOptions(vm.typeOptions)}
        description={providedBy(vm.typeOptions, node.type)}
        startIcon={vm.typeIcon ?? <CategoryIcon />}
        validation={
            vm.typeChangeRefusal ? { isValid: false, message: vm.typeChangeRefusal } : undefined
        }
        disabled={vm.kind === "readOnly"}
        onChange={(type: string) => presenter.nodeForm.setType(type)}
    />
));
