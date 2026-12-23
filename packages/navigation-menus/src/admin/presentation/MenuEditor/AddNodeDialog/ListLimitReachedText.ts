import { MAX_LIST_NODES } from "~/shared/menuTree.js";

export class ListLimitReachedText {
    public static of(count: number): string {
        return `Unavailable: this menu has ${count} of ${MAX_LIST_NODES} list nodes. Remove one to add another.`;
    }
}
