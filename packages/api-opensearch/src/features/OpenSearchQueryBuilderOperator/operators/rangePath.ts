import type { OpenSearchQueryBuilderOperator } from "../abstractions/OpenSearchQueryBuilderOperator.js";

/*
 * Strings are compared on the keyword copy of the field. Other values, like numbers, have no such copy.
 */
export const rangePath = (params: OpenSearchQueryBuilderOperator.Params): string => {
    const { value, path, basePath } = params;
    const values = Array.isArray(value) ? value : [value];

    return values.every(item => typeof item === "string") ? path : basePath;
};
