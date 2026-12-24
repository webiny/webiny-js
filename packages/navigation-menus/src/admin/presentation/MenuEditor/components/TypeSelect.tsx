import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Select } from "@webiny/admin-ui";
import { ReactComponent as CategoryIcon } from "@webiny/icons/category.svg";
import { NODE_SETTING_LABELS } from "~/admin/domain/nodeSettingLabels.js";
import { NodeTypeOptions } from "~/admin/presentation/MenuEditor/NodeForm/NodeTypeOptions.js";
import type { NodeFormProps } from "./NodeFormProps.js";

export const TypeSelect = createReactiveComponent(({ presenter, node, vm }: NodeFormProps) => (
    <Select
        label={NODE_SETTING_LABELS.type}
        displayResetAction={false}
        value={node.type}
        options={NodeTypeOptions.grouped(vm.typeOptions)}
        description={NodeTypeOptions.providedBy(vm.typeOptions, node.type)}
        startIcon={vm.typeIcon ?? <CategoryIcon />}
        validation={
            vm.typeChangeRefusal ? { isValid: false, message: vm.typeChangeRefusal } : undefined
        }
        disabled={vm.kind === "readOnly"}
        onChange={(type: string) => presenter.nodeForm.setType(type)}
    />
));
