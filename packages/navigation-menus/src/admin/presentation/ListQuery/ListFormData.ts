import { ListQueryWhere } from "~/admin/domain/listQuery/ListQueryWhere.js";
import { ListLimit } from "./ListLimit.js";

/** The data of a list form with one of its keys written, or `null` when nothing changes. */
export class ListFormData {
    /**
     * The form data with the typed limit written (removed when the text is not a limit), or `null`
     * when the stored limit does not change.
     */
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

    /**
     * The form data with `where` written (removed for `undefined`), or `null` when the data already
     * holds the same filter, so nothing is written.
     */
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
