import type { ReviewListMeta } from "./types.js";
import type { ReviewWithFlags } from "./types.js";

export interface ReviewListPage {
    items: ReviewWithFlags[];
    meta: ReviewListMeta;
}
