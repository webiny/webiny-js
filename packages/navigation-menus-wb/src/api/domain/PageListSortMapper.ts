import type { CmsEntryListSort } from "@webiny/api-headless-cms/types/index.js";
import type { PageListSort } from "./PageListQuery.js";

export class PageListSortMapper {
    // `publishedOn` maps to `firstPublishedOn`: stable across republishes.
    static map(sort: PageListSort[]): CmsEntryListSort {
        if (sort.length === 0) {
            return ["firstPublishedOn_DESC"];
        }
        const mapped = sort.map(item => {
            return item.replace("publishedOn", "firstPublishedOn");
        });
        return mapped as CmsEntryListSort;
    }
}
