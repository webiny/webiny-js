import type { CmsListField } from "./EntryListQuery.js";
import type { CmsListModel } from "./EntryListQuery.js";
import type { EntryListQuery } from "./EntryListQuery.js";
import type { EntryListQueryIssue } from "./EntryListQuery.js";
import type { EntryListWhere } from "./EntryListQuery.js";
import { CmsListFields } from "./CmsListFields.js";
import { DateOnlyCondition } from "./DateOnlyCondition.js";
import { WhereKey } from "./WhereKey.js";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;

/** Date equality compares the stored value, which is a full datetime. */
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T/;

/** Checks a stored entry list query against the fields its model offers now. */
export class EntryListQueryChecker {
    static check(model: CmsListModel, query: EntryListQuery): EntryListQueryIssue[] {
        const fields = new Map<string, CmsListField>();
        for (const field of CmsListFields.from(model).toList()) {
            fields.set(field.id, field);
        }
        const issues: EntryListQueryIssue[] = [];

        if (query.where) {
            EntryListQueryChecker.checkWhere(query.where, "where", fields, issues);
        }

        query.sort.forEach((item, index) => {
            const path = `sort.${index}`;
            const match = /^(.+)_(ASC|DESC)$/.exec(item);
            const field = match ? fields.get(match[1]) : undefined;
            if (!match || !field) {
                const removed = WhereKey.stripOperator(item);
                issues.push({
                    path,
                    error: {
                        code: "fieldRemoved",
                        area: "order",
                        field: removed,
                        message: `The field "${removed}" is not available.`
                    }
                });
                return;
            }
            if (!field.sortable) {
                issues.push({
                    path,
                    error: {
                        code: "operatorNotAllowed",
                        area: "order",
                        field: field.id,
                        message: `The field "${field.id}" cannot be sorted.`
                    }
                });
            }
        });

        return issues;
    }

    private static isScalarOf(valueType: CmsListField["valueType"], value: unknown): boolean {
        switch (valueType) {
            case "number":
                return typeof value === "number" && Number.isFinite(value);
            case "boolean":
                return typeof value === "boolean";
            case "date":
                return (
                    typeof value === "string" &&
                    ISO_DATE.test(value) &&
                    !isNaN(Date.parse(value)) &&
                    DateOnlyCondition.isDay(value.slice(0, 10))
                );
            case "dateOnly":
                return DateOnlyCondition.isDay(value);
            default:
                return typeof value === "string";
        }
    }

    private static isValueValid(field: CmsListField, operator: string, value: unknown): boolean {
        if (value === null) {
            // `folderId: null` would match entries without a folder, which `folderId` does not offer.
            return field.id !== "folderId" && (operator === "eq" || operator === "not");
        }
        if (operator === "in" || operator === "not_in") {
            return (
                Array.isArray(value) &&
                value.length > 0 &&
                value.every(item => EntryListQueryChecker.isScalarOf(field.valueType, item))
            );
        }
        if (operator === "between" || operator === "not_between") {
            return (
                Array.isArray(value) &&
                value.length === 2 &&
                value.every(item => EntryListQueryChecker.isScalarOf("number", item))
            );
        }
        if (field.valueType === "date" && (operator === "eq" || operator === "not")) {
            return (
                typeof value === "string" &&
                EntryListQueryChecker.isScalarOf("date", value) &&
                ISO_DATETIME.test(value)
            );
        }
        return EntryListQueryChecker.isScalarOf(field.valueType, value);
    }

    private static checkWhere(
        where: EntryListWhere,
        path: string,
        fields: Map<string, CmsListField>,
        issues: EntryListQueryIssue[]
    ): void {
        const fieldKeys = fields.keys();
        const fieldIds = new Set(fieldKeys);

        for (const [key, value] of Object.entries(where)) {
            if (value === undefined) {
                continue;
            }
            const keyPath = `${path}.${key}`;

            if (key === "AND" || key === "OR") {
                if (!Array.isArray(value)) {
                    issues.push({
                        path: keyPath,
                        error: {
                            code: "fieldTypeChanged",
                            area: "conditions",
                            field: key,
                            message: `"${key}" must be a list of conditions.`
                        }
                    });
                    continue;
                }
                const children = value as EntryListWhere[];
                children.forEach((child, index) => {
                    EntryListQueryChecker.checkWhere(child, `${keyPath}.${index}`, fields, issues);
                });
                continue;
            }

            const parsed = WhereKey.parse(key, fieldIds);
            const field = parsed ? fields.get(parsed.fieldId) : undefined;
            if (!parsed || !field) {
                const removed = WhereKey.stripOperator(key);
                issues.push({
                    path: keyPath,
                    error: {
                        code: "fieldRemoved",
                        area: "conditions",
                        field: removed,
                        message: `The field "${removed}" is not available.`
                    }
                });
                continue;
            }
            if (!field.operators.includes(parsed.operator)) {
                issues.push({
                    path: keyPath,
                    error: {
                        code: "operatorNotAllowed",
                        area: "conditions",
                        field: field.id,
                        message: `The operator "${parsed.operator}" is not allowed for "${field.id}".`
                    }
                });
                continue;
            }
            if (!EntryListQueryChecker.isValueValid(field, parsed.operator, value)) {
                issues.push({
                    path: keyPath,
                    error: {
                        code: "fieldTypeChanged",
                        area: "conditions",
                        field: field.id,
                        message: `The value of "${key}" does not fit the field.`
                    }
                });
            }
        }
    }
}
