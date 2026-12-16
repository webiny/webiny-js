import type { NavigationNodeQueryArea } from "./NodeType/types.js";

export type ListQueryErrorField = "where" | "sort" | "limit";

/** The part of a stored list query a schema issue points at: the rule's field and its area. */
export class ListQueryErrorKey {
    public readonly field: ListQueryErrorField;
    public readonly area: NavigationNodeQueryArea;

    private constructor(field: ListQueryErrorField, area: NavigationNodeQueryArea) {
        this.field = field;
        this.area = area;
    }

    public static from(key: PropertyKey | undefined): ListQueryErrorKey {
        if (key === "sort") {
            return new ListQueryErrorKey("sort", "order");
        }
        if (key === "limit") {
            return new ListQueryErrorKey("limit", "limit");
        }
        return new ListQueryErrorKey("where", "conditions");
    }
}
