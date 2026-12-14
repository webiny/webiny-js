import React from "react";
import { useMemo } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Select } from "@webiny/admin-ui";
import { ListView } from "@webiny/app-admin/components/ListView/index.js";
import { useBind } from "@webiny/app-admin/exports/admin/form.js";
import { LanguageOptionText } from "~/admin/domain/LanguageOptionText.js";
import { NO_LANGUAGE_FILTER } from "../abstractions.js";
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
        <Select
            label={"Status"}
            options={STATUS_ITEMS}
            value={bind.value ?? ALL}
            onChange={bind.onChange}
        />
    );
};

interface LanguageFilterProps {
    options: MenuLanguageOption[];
}

const LanguageFilter = ({ options }: LanguageFilterProps) => {
    const bind = useBind({ name: "language", beforeChange: clearAll });
    const items = useMemo(() => {
        const languageItems = options.map(option => {
            if (option.code === NO_LANGUAGE_FILTER) {
                return { label: option.label, value: option.code };
            }
            const text = LanguageOptionText.from(option.code, option.label);
            return { label: text.toString(), value: option.code };
        });
        return [{ label: "All languages", value: ALL }, ...languageItems];
    }, [options]);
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
export const MenuListFilters = createReactiveComponent(
    ({ languageOptions }: MenuListFiltersProps) => {
        return (
            <ListView.Filters
                filters={[
                    { name: "status", element: <StatusFilter /> },
                    { name: "language", element: <LanguageFilter options={languageOptions} /> }
                ]}
            />
        );
    }
);
