import type { ListSort } from "~/types.js";
import type { CmsEntryListSort } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryListSortAsc } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryListSortDesc } from "@webiny/api-headless-cms/types/index.js";

export const createListSort = (sort?: ListSort): CmsEntryListSort | undefined => {
    if (!sort) {
        return;
    }

    return Object.keys(sort).map(key => {
        return `${key}_${sort[key]}` as CmsEntryListSortAsc | CmsEntryListSortDesc;
    });
};
