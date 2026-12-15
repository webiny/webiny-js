import type { DataTableSorting } from "@webiny/admin-ui";
import type { ReviewListSortField } from "./abstractions.js";
import { REVIEW_LIST_SORT_COLUMNS } from "./reviewListSortColumns.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";

export class ReviewListSorting {
    private static readonly FIELDS = Object.keys(REVIEW_LIST_SORT_COLUMNS) as ReviewListSortField[];

    private static readonly ASCENDING: Record<ReviewListSortField, ReviewListSort> = {
        title: "title_ASC",
        lastChangedOn: "lastChangedOn_ASC"
    };

    private static readonly DESCENDING: Record<ReviewListSortField, ReviewListSort> = {
        title: "title_DESC",
        lastChangedOn: "lastChangedOn_DESC"
    };

    static tableSorting(sort: ReviewListSort): DataTableSorting {
        const [field, direction] = sort.split("_") as [ReviewListSortField, string];
        return [{ id: REVIEW_LIST_SORT_COLUMNS[field], desc: direction === "DESC" }];
    }

    static clickedField(
        current: DataTableSorting,
        next: DataTableSorting
    ): ReviewListSortField | null {
        const activeColumn = current[0]?.id;
        const nextColumns = next.map(sort => sort.id);
        const column = nextColumns.find(id => id !== activeColumn) ?? activeColumn;

        return (
            ReviewListSorting.FIELDS.find(field => REVIEW_LIST_SORT_COLUMNS[field] === column) ??
            null
        );
    }

    static toggle(sort: ReviewListSort, field: ReviewListSortField): ReviewListSort {
        if (sort === ReviewListSorting.ASCENDING[field]) {
            return ReviewListSorting.DESCENDING[field];
        }
        return ReviewListSorting.ASCENDING[field];
    }
}
