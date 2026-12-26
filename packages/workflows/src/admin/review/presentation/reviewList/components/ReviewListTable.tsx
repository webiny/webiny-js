import React from "react";
import { useMemo } from "react";
import { useState } from "react";
import { Button } from "@webiny/admin-ui";
import { DataTable } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { DataTableColumns } from "@webiny/admin-ui";
import type { DataTableColumnVisibility } from "@webiny/admin-ui";
import type { OnDataTableSortingChange } from "@webiny/admin-ui";
import { createReactiveComponent } from "@webiny/app-admin";
import type { ReviewListPresenter } from "../abstractions.js";
import type { ReviewListRowVm } from "../abstractions.js";
import { ReviewListSorting } from "~/admin/review/presentation/reviewList/ReviewListSorting.js";
import { ReviewListContentTypeCell } from "./ReviewListContentTypeCell.js";
import { ReviewListNameCell } from "./ReviewListNameCell.js";
import { ReviewListRowActions } from "./ReviewListRowActions.js";
import { ReviewListWorkflowCell } from "./ReviewListWorkflowCell.js";

export interface ReviewListTableProps {
    presenter: ReviewListPresenter.Interface;
    showContentType: boolean;
}

interface ReviewListTableEntry extends ReviewListRowVm {
    id: string;
}

export const ReviewListTable = createReactiveComponent((props: ReviewListTableProps) => {
    const { presenter, showContentType } = props;
    const vm = presenter.vm;
    const [columnVisibility, setColumnVisibility] = useState<DataTableColumnVisibility>({});

    const columns = useMemo(() => {
        const result: DataTableColumns<ReviewListTableEntry> = {
            title: {
                header: "Name",
                cell: row => <ReviewListNameCell row={row} />,
                enableSorting: true,
                enableHiding: false,
                size: 400
            }
        };
        if (showContentType) {
            result.contentTypeLabel = {
                header: "Content model",
                cell: row => <ReviewListContentTypeCell row={row} />,
                size: 160
            };
        }
        result.requesterName = {
            header: "Requested by",
            cell: row => row.requesterName,
            size: 160
        };
        result.lastChange = {
            header: "Modified",
            cell: row => row.lastChange,
            enableSorting: true,
            size: 110
        };
        result.stepTitle = {
            header: "Workflow",
            cell: row => <ReviewListWorkflowCell row={row} />,
            truncate: false,
            enableResizing: false,
            size: 224
        };
        result.actions = {
            header: "",
            cell: row => <ReviewListRowActions row={row} presenter={presenter} />,
            enableSorting: false,
            enableHiding: false,
            enableResizing: false,
            truncate: false,
            size: 64
        };
        return result;
    }, [presenter, showContentType]);

    const data = useMemo(() => {
        return vm.rows.map(row => ({ ...row, id: row.reviewId }));
    }, [vm.rows]);

    const highlightedRows = useMemo(() => {
        return data.filter(row => row.highlighted);
    }, [data]);

    const sorting = useMemo(() => ReviewListSorting.from(vm.sort).toTable(), [vm.sort]);

    const onSortingChange: OnDataTableSortingChange = updater => {
        const next = typeof updater === "function" ? updater(sorting) : updater;
        const field = ReviewListSorting.clickedField(sorting, next);
        if (field) {
            void presenter.toggleSort(field);
        }
    };

    const shownLabel = vm.rows.length === 1 ? "review" : "reviews";
    const shownText = `Showing ${vm.rows.length} ${shownLabel}.`;

    let loadMore: React.ReactNode = null;
    if (vm.hasMore) {
        loadMore = (
            <Button
                variant="tertiary"
                size="sm"
                text={vm.loadingMore ? "Loading…" : "Load more"}
                disabled={vm.loadingMore}
                onClick={() => presenter.loadMore()}
            />
        );
    }

    return (
        <>
            <div className="px-sm">
                <DataTable
                    columns={columns}
                    data={data}
                    sorting={sorting}
                    onSortingChange={onSortingChange}
                    columnVisibility={columnVisibility}
                    onColumnVisibilityChange={setColumnVisibility}
                    selectedRows={highlightedRows}
                    stickyHeader={true}
                />
            </div>
            <div data-role="review-list-footer">
                <Separator />
                <div className="h-xl px-lg py-sm flex items-center justify-between">
                    <Text size="sm" as="div">
                        {shownText}
                    </Text>
                    {loadMore}
                </div>
            </div>
        </>
    );
});
