import React from "react";
import { useMemo } from "react";
import { Select } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import { useListView } from "@webiny/app-admin/components/ListView/index.js";
import { AllFilterValue } from "~/admin/presentation/MenuList/AllFilterValue.js";
import { LanguageOptionText } from "~/admin/domain/LanguageOptionText.js";
import { NO_LANGUAGE_FILTER } from "~/admin/presentation/MenuList/abstractions.js";
import type { MenuLanguageOption } from "~/admin/presentation/MenuList/abstractions.js";

export interface LanguageFilterProps {
    options: MenuLanguageOption[];
}

export const LanguageFilter = createReactiveComponent(({ options }: LanguageFilterProps) => {
    const { list, actions } = useListView();
    const value = AllFilterValue.selected(list.filters.language);
    const items = useMemo(() => {
        const languageItems = options.map(option => {
            if (option.code === NO_LANGUAGE_FILTER) {
                return { label: option.label, value: option.code };
            }
            const text = LanguageOptionText.from(option.code, option.label);
            return { label: text.toString(), value: option.code };
        });
        return [{ label: "All languages", value: AllFilterValue.VALUE }, ...languageItems];
    }, [options]);

    const onChange = (language: string) => {
        if (AllFilterValue.isAll(language)) {
            actions.filter.clear("language");
            return;
        }
        actions.filter.set("language", language);
    };

    return <Select label={"Language"} options={items} value={value} onChange={onChange} />;
});
