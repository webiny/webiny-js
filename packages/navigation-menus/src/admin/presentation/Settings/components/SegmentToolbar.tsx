import React from "react";
import { Icon } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import type { SegmentFilter } from "~/admin/presentation/Settings/SegmentFilter.js";

interface FilterItem {
    label: string;
    value: SegmentFilter;
}

const SHOW_TEXT = "Show";

const FILTER_ITEMS: FilterItem[] = [
    { label: "All", value: "all" },
    { label: "Own pattern", value: "own" },
    { label: "With problems", value: "problems" }
];

export interface SegmentToolbarProps {
    total: number;
    filter: SegmentFilter;
    search: string;
    onFilter(filter: SegmentFilter): void;
    onSearch(search: string): void;
}

/** The search and the filter above a long list of segment items. */
export const SegmentToolbar = ({
    total,
    filter,
    search,
    onFilter,
    onSearch
}: SegmentToolbarProps) => {
    const placeholder = `Filter ${total} items`;
    const changeFilter = (value: string) => {
        const next = FILTER_ITEMS.find(item => item.value === value);
        if (next) {
            onFilter(next.value);
        }
    };
    return (
        <div className={"flex items-end gap-sm"}>
            <div className={"flex-1 min-w-0"}>
                <Input
                    value={search}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    size={"md"}
                    startIcon={<Icon icon={<SearchIcon />} label={"Search"} />}
                    onChange={(value: string) => onSearch(value)}
                />
            </div>
            <div className={"shrink-0"}>
                <SegmentedControl
                    label={SHOW_TEXT}
                    items={FILTER_ITEMS}
                    value={filter}
                    variant={"ghost"}
                    onChange={changeFilter}
                />
            </div>
        </div>
    );
};
