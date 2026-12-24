import WebinyError from "@webiny/error";
import { SearchableJsonCondition } from "@webiny/api-headless-cms/domain/contentEntry/SearchableJsonCondition.js";
import { createBaseQuery } from "~/operations/entry/elasticsearch/initialQuery.js";
import { getPopulated } from "~/features/CmsEntryOpenSearchExecFiltering/populated.js";
import { CmsEntryOpenSearchFilter } from "../abstractions/CmsEntryOpenSearchFilter.js";

/**
 * The operator of a key inside searchable JSON is read by `SearchableJsonCondition` from a fixed
 * list, never from the operator registry. Each leaf is applied with the positive operator on the
 * key path, except `contains` and `startsWith`: those are case-insensitive `wildcard` queries on
 * the `keyword` sub-field of the key, with `\\`, `*` and `?` escaped, so they match literally.
 * `contains` splits the value on whitespace into one wildcard per word, all in the same leaf, like
 * the in-memory and PG storages. A negated leaf is applied to its own query first, and that query
 * goes into `must_not`.
 * A null value is an `exists` check on the key itself or on its `keyword` sub-field (a text field
 * holding "" has no terms, only the `keyword` sub-field exists for it; numbers and booleans have
 * no sub-field): missing for `eq`, existing for `not`.
 */
const RANGE_OPERATORS = ["gt", "gte", "lt", "lte", "between"];

class SearchableJsonFilterImpl implements CmsEntryOpenSearchFilter.Interface {
    public readonly fieldType = "searchable-json";

    public exec(params: CmsEntryOpenSearchFilter.ExecParams): void {
        const { applyFiltering, operator, value, field, query } = params;

        const fieldId = field.field.fieldId;

        if (!field.searchable) {
            const identifier = [...field.parents.map(p => p.fieldId), fieldId].join(".");
            throw new WebinyError(`Field "${identifier}" is not searchable.`);
        }

        SearchableJsonCondition.assertNoFieldOperator(fieldId, operator, false);

        const condition = SearchableJsonCondition.from(fieldId, value);

        const basePath = [...field.parents.map(p => p.storageId), field.field.storageId];

        for (const leaf of condition.leaves) {
            const leafParams = {
                ...params,
                operator: leaf.operator,
                value: { [leaf.path.join(".")]: leaf.value }
            };

            if (leaf.value === null) {
                const existsPath = [...basePath, ...leaf.path].join(".");
                const exists = {
                    bool: {
                        should: [
                            { exists: { field: existsPath } },
                            { exists: { field: `${existsPath}.keyword` } }
                        ],
                        minimum_should_match: 1
                    }
                };
                if (leaf.negate) {
                    query.filter.push(exists);
                } else {
                    query.must_not.push(exists);
                }
                continue;
            }

            const leafQuery = leaf.negate ? createBaseQuery() : query;

            if (leaf.operator === "contains" || leaf.operator === "startsWith") {
                const keywordPath = [...basePath, ...leaf.path, "keyword"].join(".");
                let texts = [String(leaf.value)];
                if (leaf.operator === "contains") {
                    texts = String(leaf.value).trim().split(/\s+/);
                }
                for (const text of texts) {
                    const escaped = text.replace(/[\\*?]/g, match => `\\${match}`);
                    const pattern = leaf.operator === "contains" ? `*${escaped}*` : `${escaped}*`;
                    leafQuery.filter.push({
                        wildcard: { [keywordPath]: { value: pattern, case_insensitive: true } }
                    });
                }
            } else if (
                RANGE_OPERATORS.includes(leaf.operator) &&
                [leaf.value].flat().every(value => typeof value === "number")
            ) {
                // Numbers have no `keyword` sub-field, and the range operators query it by default.
                applyFiltering({
                    ...leafParams,
                    field: { ...field, keyword: false },
                    query: leafQuery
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
