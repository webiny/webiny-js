export type PageListSort = "publishedOn_ASC" | "publishedOn_DESC";

export type PageListWhere = {
    path?: string;
    path_startsWith?: string;
    title?: string;
    title_contains?: string;
    folderId?: string;
    AND?: PageListWhere[];
    OR?: PageListWhere[];
};

export type PageListQuery = {
    where?: PageListWhere;
    sort: PageListSort[];
    limit: number;
};
