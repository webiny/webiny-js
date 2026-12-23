export type WbPageListSort = "publishedOn_DESC" | "publishedOn_ASC";

export class WbPageListStoredSort {
    private static readonly DEFAULT_SORT: WbPageListSort = "publishedOn_DESC";
    private static readonly SORTS: WbPageListSort[] = ["publishedOn_DESC", "publishedOn_ASC"];

    private constructor(readonly sort: WbPageListSort | null) {}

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

    static isSort(value: unknown): value is WbPageListSort {
        return WbPageListStoredSort.SORTS.some(sort => sort === value);
    }
}
