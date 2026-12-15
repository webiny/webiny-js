import React from "react";
import { useMemo } from "react";
import { Select } from "@webiny/admin-ui";
import { useBind } from "@webiny/app-admin/exports/admin/form.js";
import { AllFilterValue } from "~/admin/presentation/MenuList/AllFilterValue.js";
import { LanguageOptionText } from "~/admin/domain/LanguageOptionText.js";
import { NO_LANGUAGE_FILTER } from "~/admin/presentation/MenuList/abstractions.js";
import type { MenuLanguageOption } from "~/admin/presentation/MenuList/abstractions.js";

export interface LanguageFilterProps {
    options: MenuLanguageOption[];
}

export const LanguageFilter = ({ options }: LanguageFilterProps) => {
    const bind = useBind({ name: "language", beforeChange: AllFilterValue.clear });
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
    return (
        <Select
            label={"Language"}
            options={items}
            value={bind.value ?? AllFilterValue.VALUE}
            onChange={bind.onChange}
        />
    );
};
