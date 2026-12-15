import React from "react";
import { Select } from "@webiny/admin-ui";
import { useBind } from "@webiny/app-admin/exports/admin/form.js";

/** "All" and "All languages" clear their filter key. */
const ALL = "all";

const STATUS_ITEMS = [
    { label: "All", value: ALL },
    { label: "Draft", value: "draft" },
    { label: "Published", value: "published" },
    { label: "Changes pending", value: "changesPending" },
    { label: "Needs attention", value: "needsAttention" }
];

const clearAll = (value: string | undefined, cb: (value: string | undefined) => void): void => {
    cb(!value || value === ALL ? undefined : value);
};

export const StatusFilter = () => {
    const bind = useBind({ name: "status", beforeChange: clearAll });
    return (
        <Select
            label={"Status"}
            options={STATUS_ITEMS}
            value={bind.value ?? ALL}
            onChange={bind.onChange}
        />
    );
};
