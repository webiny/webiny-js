export type WbPageListSort = "publishedOn_DESC" | "publishedOn_ASC";

/** The order a `wbPageList` node stores; no `sort`, or an empty one, is the server default. */
export class WbPageListStoredSort {
    private static readonly DEFAULT_SORT: WbPageListSort = "publishedOn_DESC";
    private static readonly SORTS: WbPageListSort[] = ["publishedOn_DESC", "publishedOn_ASC"];

    private constructor(
        /** `null` when the stored sort is not one of the page list orders. */
        readonly sort: WbPageListSort | null
    ) {}

    static from(data: Record<string, unknown>): WbPageListStoredSort {
        if (data.sort === undefined || (Array.isArray(data.sort) && data.sort.length === 0)) {
            return new WbPageListStoredSort(WbPageListStoredSort.DEFAULT_SORT);
        }
        const first = Array.isArray(data.sort) ? data.sort[0] : undefined;
        if (WbPageListStoredSort.isSort(first)) {
            return new WbPageListStoredSort(first);
        }
        return new WbPageListStoredSort(null);
    }

    private static isSort(value: unknown): value is WbPageListSort {
        return WbPageListStoredSort.SORTS.some(sort => sort === value);
    }
}
