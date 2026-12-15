import { LIST_DEFAULT_SORT_DIRECTION } from "./listDefaultSort.js";
import { LIST_DEFAULT_SORT_FIELD } from "./listDefaultSort.js";

export type ListSortDirection = "ASC" | "DESC";

/** The order a `cmsEntryList` node stores; no `sort`, or an empty one, reads as the default order. */
export class ListStoredSort {
    private static readonly SORT_TEXT = /^(.+)_(ASC|DESC)$/;

    private constructor(
        /** `null` when the stored sort does not read as `<field>_<direction>`. */
        readonly field: string | null,
        readonly direction: ListSortDirection
    ) {}

    /** The server rejects `[]` on save, so an empty `sort` is the default order too. */
    static from(data: Record<string, unknown>): ListStoredSort {
        if (data.sort === undefined || (Array.isArray(data.sort) && data.sort.length === 0)) {
            return new ListStoredSort(LIST_DEFAULT_SORT_FIELD, LIST_DEFAULT_SORT_DIRECTION);
        }
        const first = Array.isArray(data.sort) ? data.sort[0] : undefined;
        const match = typeof first === "string" ? ListStoredSort.SORT_TEXT.exec(first) : null;
        if (!match) {
            return new ListStoredSort(null, LIST_DEFAULT_SORT_DIRECTION);
        }
        const direction = match[2] === "ASC" ? "ASC" : "DESC";
        return new ListStoredSort(match[1], direction);
    }
}
