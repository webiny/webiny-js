export const WB_PAGE_LIST_DEFAULT_LIMIT = 10;
export const WB_PAGE_LIST_MAX_LIMIT = 100;

export type PageListSort = "publishedOn_ASC" | "publishedOn_DESC";

export interface PageListWhere {
    path?: string;
    path_startsWith?: string;
    title?: string;
    title_contains?: string;
    folderId?: string;
    AND?: PageListWhere[];
    OR?: PageListWhere[];
}

export interface PageListQuery {
    where?: PageListWhere;
    sort: PageListSort[];
    limit: number;
}
