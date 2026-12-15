import React from "react";
import { Select } from "@webiny/admin-ui";
import { useBind } from "@webiny/app-admin/exports/admin/form.js";
import { AllFilterValue } from "~/admin/presentation/MenuList/AllFilterValue.js";

const STATUS_ITEMS = [
    { label: "All", value: AllFilterValue.VALUE },
    { label: "Draft", value: "draft" },
    { label: "Published", value: "published" },
    { label: "Changes pending", value: "changesPending" },
    { label: "Needs attention", value: "needsAttention" }
];

export const StatusFilter = () => {
    const bind = useBind({ name: "status", beforeChange: AllFilterValue.clear });
    return (
        <Select
            label={"Status"}
            options={STATUS_ITEMS}
            value={bind.value ?? AllFilterValue.VALUE}
            onChange={bind.onChange}
        />
    );
};
