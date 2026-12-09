import WebinyError from "@webiny/error";
import { SearchableJsonCondition } from "@webiny/api-headless-cms/domain/contentEntry/SearchableJsonCondition.js";
import { InvalidWhereConditionError } from "@webiny/api-headless-cms/features/contentEntry/GetUniqueFieldValues/errors.js";
import { createBaseQuery } from "~/operations/entry/elasticsearch/initialQuery.js";
import { getPopulated } from "~/features/CmsEntryOpenSearchExecFiltering/populated.js";
import { CmsEntryOpenSearchFilter } from "../abstractions/CmsEntryOpenSearchFilter.js";

/**
 * The operator of a key inside searchable JSON is read by `SearchableJsonCondition` from a fixed
 * list, never from the operator registry. Each leaf is applied with the positive operator on the
 * key path, except `contains` and `startsWith`: those are case-insensitive `wildcard` queries on
 * the `keyword` sub-field of the key, with `\\`, `*` and `?` escaped, so they match literally. A negated leaf is applied to its own query first, and that query goes into `must_not`.
 * A null value is an `exists` check on the key itself, not on its `keyword` sub-field, because numbers
 * and booleans have none: missing for `eq`, existing for `not`.
 */
class SearchableJsonFilterImpl implements CmsEntryOpenSearchFilter.Interface {
    public readonly fieldType = "searchable-json";

    public exec(params: CmsEntryOpenSearchFilter.ExecParams): void {
        const { applyFiltering, operator, value, field, query, key } = params;

        const fieldId = field.field.fieldId;

        if (!field.searchable) {
            const identifier = [...field.parents.map(p => p.fieldId), fieldId].join(".");
            throw new WebinyError(`Field "${identifier}" is not searchable.`);
        }

        if (operator !== "eq") {
            throw new InvalidWhereConditionError(
                `Put the operator on the key, for example \`${fieldId}: { title_contains: ... }\`.`,
                { [key]: value }
            );
        }

        const condition = SearchableJsonCondition.from(fieldId, value);

        const basePath = [...field.parents.map(p => p.storageId), field.field.storageId];

        for (const leaf of condition.leaves) {
            const leafParams = {
                ...params,
                operator: leaf.operator,
                value: { [leaf.path.join(".")]: leaf.value }
            };

            if (leaf.value === null) {
                const exists = { exists: { field: [...basePath, ...leaf.path].join(".") } };
                if (leaf.negate) {
                    query.filter.push(exists);
                } else {
                    query.must_not.push(exists);
                }
                continue;
            }

            const leafQuery = leaf.negate ? createBaseQuery() : query;

            if (leaf.operator === "contains" || leaf.operator === "startsWith") {
                const escaped = String(leaf.value).replace(/[\\*?]/g, match => `\\${match}`);
                const pattern = leaf.operator === "contains" ? `*${escaped}*` : `${escaped}*`;
                const keywordPath = [...basePath, ...leaf.path, "keyword"].join(".");
                leafQuery.filter.push({
                    wildcard: { [keywordPath]: { value: pattern, case_insensitive: true } }
                });
            } else {
                applyFiltering({ ...leafParams, query: leafQuery });
            }

            if (!leaf.negate) {
                continue;
            }
            const populated = getPopulated(leafQuery);
            if (Object.keys(populated).length === 0) {
                continue;
            }
            query.must_not.push({ bool: populated });
        }
    }
}

export const SearchableJsonFilter = CmsEntryOpenSearchFilter.createImplementation({
    implementation: SearchableJsonFilterImpl,
    dependencies: []
});
