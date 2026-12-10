import React from "react";
import { observer } from "mobx-react-lite";
import { Button, SegmentedControl } from "@webiny/admin-ui";
import { CopyEditorPresenter } from "../CopyEditor/abstractions.js";
import type { CopyTreeFilter } from "../CopyEditor/CopyTreeReview.js";

// Placeholders (7f Decisions 6, 7, 15; brief: All / Flagged / Changed by sync).
const FILTER_ITEMS = [
    { label: "All", value: "all" },
    { label: "Flagged", value: "flagged" },
    { label: "Changed by sync", value: "syncChanged" }
];

const isFilter = (value: string): value is CopyTreeFilter =>
    FILTER_ITEMS.some(item => item.value === value);

export interface CopyTreeFilterBarProps {
    presenter: CopyEditorPresenter.Interface;
}

/** The copy's tree filter beside the search, and "Select all (n)" under a filter (7f Decisions 6, 7). */
export const CopyTreeFilterBar = observer(({ presenter }: CopyTreeFilterBarProps) => {
    const { vm } = presenter;
    if (!vm.active) {
        return null;
    }

    return (
        <div className={"flex items-center gap-sm"}>
            <SegmentedControl
                items={FILTER_ITEMS}
                value={vm.filter}
                variant={"ghost"}
                onChange={(value: string) => {
                    if (isFilter(value)) {
                        presenter.setFilter(value);
                    }
                }}
            />
            {vm.selectAllCount !== null ? (
                <Button
                    variant={"link"}
                    size={"sm"}
                    text={`Select all (${vm.selectAllCount})`}
                    onClick={() => presenter.selectAllShown()}
                />
            ) : null}
        </div>
    );
});
