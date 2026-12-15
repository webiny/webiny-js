import React from "react";
import { useMemo } from "react";
import { Select } from "@webiny/admin-ui";
import { useBind } from "@webiny/app-admin/exports/admin/form.js";
import { LanguageOptionText } from "~/admin/domain/LanguageOptionText.js";
import { NO_LANGUAGE_FILTER } from "../abstractions.js";
import type { MenuLanguageOption } from "../abstractions.js";

/** "All" and "All languages" clear their filter key. */
const ALL = "all";

const clearAll = (value: string | undefined, cb: (value: string | undefined) => void): void => {
    cb(!value || value === ALL ? undefined : value);
};

export interface LanguageFilterProps {
    options: MenuLanguageOption[];
}

export const LanguageFilter = ({ options }: LanguageFilterProps) => {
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
