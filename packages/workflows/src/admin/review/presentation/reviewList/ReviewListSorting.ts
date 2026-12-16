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

    private constructor(private readonly sort: ReviewListSort) {}

    static from(sort: ReviewListSort): ReviewListSorting {
        return new ReviewListSorting(sort);
    }

    toTable(): DataTableSorting {
        const [field, direction] = this.sort.split("_") as [ReviewListSortField, string];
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

    toggle(field: ReviewListSortField): ReviewListSorting {
        if (this.sort === ReviewListSorting.ASCENDING[field]) {
            return new ReviewListSorting(ReviewListSorting.DESCENDING[field]);
        }
        return new ReviewListSorting(ReviewListSorting.ASCENDING[field]);
    }

    toValue(): ReviewListSort {
        return this.sort;
    }
}
