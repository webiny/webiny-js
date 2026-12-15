import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { ListView } from "@webiny/app-admin/components/ListView/index.js";
import type { MenuLanguageOption } from "~/admin/presentation/MenuList/abstractions.js";
import { LanguageFilter } from "./LanguageFilter.js";
import { StatusFilter } from "./StatusFilter.js";

export interface MenuListFiltersProps {
    languageOptions: MenuLanguageOption[];
}

/** Always shown (no toggle): status and language, read from and written to the list filters. */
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
