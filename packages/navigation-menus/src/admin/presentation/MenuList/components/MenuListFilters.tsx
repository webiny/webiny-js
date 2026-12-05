import React, { useMemo } from "react";
import { observer } from "mobx-react-lite";
import { SegmentedControl, Select } from "@webiny/admin-ui";
import { ListView } from "@webiny/app-admin/components/ListView/index.js";
import { useBind } from "@webiny/app-admin/exports/admin/form.js";
import type { MenuLanguageOption } from "../abstractions.js";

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

const StatusFilter = () => {
    const bind = useBind({ name: "status", beforeChange: clearAll });
    return (
        <SegmentedControl
            label={"Status"}
            items={STATUS_ITEMS}
            value={bind.value ?? ALL}
            onChange={bind.onChange}
        />
    );
};

interface LanguageFilterProps {
    options: MenuLanguageOption[];
}

/** "All languages" first, the languages, then "No language" (designer answer 6). */
const LanguageFilter = ({ options }: LanguageFilterProps) => {
    const bind = useBind({ name: "language", beforeChange: clearAll });
    const items = useMemo(
        () => [
            { label: "All languages", value: ALL },
            ...options.map(option => ({ label: option.label, value: option.code }))
        ],
        [options]
    );
    return (
        <Select
            label={"Language"}
            options={items}
            value={bind.value ?? ALL}
            onChange={bind.onChange}
        />
    );
};

export interface MenuListFiltersProps {
    languageOptions: MenuLanguageOption[];
}

/** Always shown (no toggle): status and language, bound to the `ListView.Filters` form. */
export const MenuListFilters = observer(({ languageOptions }: MenuListFiltersProps) => {
    return (
        <ListView.Filters
            filters={[
                // Five segments do not fit one grid column.
                { name: "status", element: <StatusFilter />, span: 2 },
                { name: "language", element: <LanguageFilter options={languageOptions} /> }
            ]}
        />
    );
});
