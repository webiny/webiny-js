import React from "react";
import { Select } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { useListView } from "@webiny/app-admin/components/ListView/index.js";
import { AllFilterValue } from "~/admin/presentation/MenuList/AllFilterValue.js";

const STATUS_ITEMS = [
    { label: "All", value: AllFilterValue.VALUE },
    { label: "Draft", value: "draft" },
    { label: "Published", value: "published" },
    { label: "Changes pending", value: "changesPending" },
    { label: "Needs attention", value: "needsAttention" }
];

export const StatusFilter = createReactiveComponent(() => {
    const { list, actions } = useListView();
    const value = AllFilterValue.selected(list.filters.status);

    const onChange = (status: string) => {
        if (AllFilterValue.isAll(status)) {
            actions.filter.clear("status");
            return;
        }
        actions.filter.set("status", status);
    };

    return <Select label={"Status"} options={STATUS_ITEMS} value={value} onChange={onChange} />;
});
