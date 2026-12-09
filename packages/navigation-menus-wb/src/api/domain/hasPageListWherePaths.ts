import type { PageListWhere } from "./PageListQuery.js";

/** True when `path` or `path_startsWith` is used anywhere in the where, including AND / OR. */
export const hasPageListWherePaths = (where: PageListWhere): boolean => {
    if (where.path !== undefined || where.path_startsWith !== undefined) {
        return true;
    }
    return [...(where.AND ?? []), ...(where.OR ?? [])].some(hasPageListWherePaths);
};
