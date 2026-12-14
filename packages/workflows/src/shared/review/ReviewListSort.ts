/*
 * Lists sort by the last review event (D119) or by title (B2 design 2). Title sorts compare the
 * trimmed, lower-cased title.
 */
export type ReviewListSort =
    | "lastChangedOn_ASC"
    | "lastChangedOn_DESC"
    | "title_ASC"
    | "title_DESC";
