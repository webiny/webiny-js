import { SearchableJsonCondition } from "@webiny/api-headless-cms/domain/contentEntry/SearchableJsonCondition.js";
import { InvalidWhereConditionError } from "@webiny/api-headless-cms/features/contentEntry/GetUniqueFieldValues/errors.js";
import type { FieldFilterCreateRegistry } from "../features/fieldFilterCreate/abstractions.js";

export const createSearchableJsonFilterCreateHandler = (): FieldFilterCreateRegistry.Handler => {
    return {
        create: params => {
            const { value, valueFilterRegistry, field: parentField, operation, negate } = params;
            const fieldId = parentField.fieldId;

            if (operation !== "eq" || negate) {
                throw new InvalidWhereConditionError(
                    `The searchable JSON field "${fieldId}" does not take an operator on the field. Put the operator on the key, for example "${fieldId}: { title_contains: ... }".`,
                    { [params.key]: value }
                );
            }

            const condition = SearchableJsonCondition.from(fieldId, value);

            const filters: FieldFilterCreateRegistry.Result[] = [];
            for (const leaf of condition.leaves) {
                const filter = valueFilterRegistry.get(leaf.operator);
                if (!filter) {
                    throw new InvalidWhereConditionError(
                        `Missing operation filter for "${leaf.operator}".`,
                        { [params.key]: value }
                    );
                }

                const path = `values.${fieldId}.${leaf.path.join(".")}`;
                filters.push({
                    field: parentField,
                    path,
                    fieldPathId: path,
                    negate: leaf.negate,
                    filter,
                    compareValue: leaf.value,
                    transformValue: <I, O>(input: I) => input as unknown as O
                });
            }
            return filters;
        }
    };
};
