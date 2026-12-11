import React from "react";
import { observer } from "mobx-react-lite";
import { Button, SegmentedControl } from "@webiny/admin-ui";
import { CopyEditorPresenter } from "../CopyEditor/abstractions.js";
import { CopyTreeReview } from "../CopyEditor/CopyTreeReview.js";
import type { CopyTreeFilter } from "../CopyEditor/CopyTreeReview.js";

// Placeholders (7f Decisions 6, 7, 15; brief: All / Flagged / Changed by sync).
const FILTER_LABELS: Record<CopyTreeFilter, string> = {
    all: "All",
    flagged: "Flagged",
    syncChanged: "Changed by sync"
};

export interface CopyTreeFilterBarProps {
    presenter: CopyEditorPresenter.Interface;
}

/**
 * The tree filter beside the search, and "Select all (n)" under a filter (7f Decisions 6, 7); an
 * original offers All and Flagged (A93).
 */
export const CopyTreeFilterBar = observer(({ presenter }: CopyTreeFilterBarProps) => {
    const { vm } = presenter;
    if (!vm.reviewActive) {
        return null;
    }
    const items = vm.filterItems.map(value => ({ label: FILTER_LABELS[value], value }));

    return (
        <div className={"flex items-center gap-sm"}>
            <SegmentedControl
                items={items}
                value={vm.filter}
                variant={"ghost"}
                onChange={(value: string) => {
                    if (CopyTreeReview.isFilter(value)) {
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
