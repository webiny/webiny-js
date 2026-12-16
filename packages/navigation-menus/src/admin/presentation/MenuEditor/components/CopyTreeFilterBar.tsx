import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { CopyEditorPresenter } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";
import { CopyTreeReview } from "~/admin/presentation/MenuEditor/CopyEditor/CopyTreeReview.js";
import type { CopyTreeFilter } from "~/admin/presentation/MenuEditor/CopyEditor/CopyTreeReview.js";

const FILTER_LABELS: Record<CopyTreeFilter, string> = {
    all: "All",
    flagged: "Flagged",
    syncChanged: "Changed by sync"
};

export interface CopyTreeFilterBarProps {
    presenter: CopyEditorPresenter.Interface;
}

/**
 * The tree filter beside the search, and "Select all (n)" under a filter; an
 * original offers All and Flagged, and only with flags.
 */
export const CopyTreeFilterBar = createReactiveComponent(
    ({ presenter }: CopyTreeFilterBarProps) => {
        const { vm } = presenter;
        if (!vm.reviewActive) {
            return null;
        }
        // Like the strip, an original without flags has no filter; under Flagged it stays to leave it.
        if (!vm.active && vm.flagCounts.length === 0 && vm.filter === "all") {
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
    }
);
