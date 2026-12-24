import { ListQueryWhere } from "~/admin/domain/listQuery/ListQueryWhere.js";
import { ListLimit } from "./ListLimit.js";

export class ListFormData {
    public static withLimitText(
        data: Record<string, unknown>,
        text: string
    ): Record<string, unknown> | null {
        const limit = ListLimit.parse(text);
        if (limit === data.limit) {
            return null;
        }
        const next = { ...data };
        if (limit === undefined) {
            delete next.limit;
        } else {
            next.limit = limit;
        }
        return next;
    }

    public static withWhere(
        data: Record<string, unknown>,
        where: Record<string, unknown> | undefined
    ): Record<string, unknown> | null {
        if (ListQueryWhere.same(where, data.where)) {
            return null;
        }
        const next = { ...data };
        if (where === undefined) {
            delete next.where;
        } else {
            next.where = where;
        }
        return next;
    }
}
