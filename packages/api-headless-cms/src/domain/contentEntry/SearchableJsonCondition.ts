import { InvalidWhereConditionError } from "~/features/contentEntry/GetUniqueFieldValues/errors.js";

export type SearchableJsonOperator =
    | "eq"
    | "in"
    | "contains"
    | "startsWith"
    | "gt"
    | "gte"
    | "lt"
    | "lte"
    | "between";

export type SearchableJsonScalar = string | number | boolean | null;

export type SearchableJsonValue = SearchableJsonScalar | SearchableJsonScalar[];

export interface SearchableJsonLeaf {
    path: string[];
    operator: SearchableJsonOperator;
    negate: boolean;
    value: SearchableJsonValue;
}

interface KeyCount {
    value: number;
}

interface OperatorSuffix {
    suffix: string;
    operator: SearchableJsonOperator;
    negate: boolean;
}

const OPERATORS: SearchableJsonOperator[] = [
    "eq",
    "in",
    "contains",
    "startsWith",
    "gt",
    "gte",
    "lt",
    "lte",
    "between"
];

const FORBIDDEN_SEGMENTS = ["__proto__", "constructor", "prototype"];
const SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;
const MAX_PATH_SEGMENTS = 10;
const MAX_SEGMENT_LENGTH = 100;
const MAX_KEYS = 50;
const MAX_IN_VALUES = 100;
const BETWEEN_VALUES = 2;

/**
 * Longest suffix first, so `price_not_in` is the `in` operator negated and not
 * the `in` operator on `price_not`.
 */
const SUFFIXES: OperatorSuffix[] = [{ suffix: "_not", operator: "eq", negate: true }];
for (const operator of OPERATORS) {
    SUFFIXES.push({ suffix: `_${operator}`, operator, negate: false });
    SUFFIXES.push({ suffix: `_not_${operator}`, operator, negate: true });
}
SUFFIXES.sort((a, b) => b.suffix.length - a.suffix.length);

export class SearchableJsonCondition {
    public readonly leaves: SearchableJsonLeaf[];

    private constructor(leaves: SearchableJsonLeaf[]) {
        this.leaves = leaves;
    }

    public get isEmpty(): boolean {
        return this.leaves.length === 0;
    }

    public static from(fieldId: string, value: unknown): SearchableJsonCondition {
        if (!SearchableJsonCondition.isPlainObject(value)) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                value,
                `The searchable JSON field "${fieldId}" takes an object. Put the operator on the key, for example "${fieldId}: { title_contains: ... }".`
            );
        }

        const leaves: SearchableJsonLeaf[] = [];
        const keyCount: KeyCount = { value: 0 };
        SearchableJsonCondition.collect(fieldId, value, value, [], leaves, keyCount);
        return new SearchableJsonCondition(leaves);
    }

    private static collect(
        fieldId: string,
        where: unknown,
        node: Record<string, unknown>,
        parent: string[],
        leaves: SearchableJsonLeaf[],
        keyCount: KeyCount
    ): void {
        for (const key of Object.keys(node)) {
            keyCount.value++;
            if (keyCount.value > MAX_KEYS) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    where,
                    `The searchable JSON field "${fieldId}" takes at most ${MAX_KEYS} keys.`
                );
            }

            const segments = key.split(".");
            const path = [...parent, ...segments];
            const child = node[key];

            for (const segment of segments) {
                SearchableJsonCondition.assertSegment(fieldId, where, segment, path);
            }
            if (path.length > MAX_PATH_SEGMENTS) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    where,
                    `The searchable JSON field "${fieldId}" has a key path with more than ${MAX_PATH_SEGMENTS} segments.`
                );
            }

            if (SearchableJsonCondition.isPlainObject(child)) {
                SearchableJsonCondition.collect(fieldId, where, child, path, leaves, keyCount);
                continue;
            }

            if (child === undefined) {
                continue;
            }

            leaves.push(SearchableJsonCondition.createLeaf(fieldId, where, path, child));
        }
    }

    private static createLeaf(
        fieldId: string,
        where: unknown,
        path: string[],
        value: unknown
    ): SearchableJsonLeaf {
        const last = path[path.length - 1];
        const match = SUFFIXES.find(item => {
            return last.length > item.suffix.length && last.endsWith(item.suffix);
        });

        const keyPath = [...path];
        let operator: SearchableJsonOperator = "eq";
        let negate = false;
        if (match) {
            keyPath[keyPath.length - 1] = last.slice(0, last.length - match.suffix.length);
            operator = match.operator;
            negate = match.negate;
        }

        for (const segment of keyPath) {
            SearchableJsonCondition.assertSegment(fieldId, where, segment, keyPath);
        }

        const checked = SearchableJsonCondition.checkValue(
            fieldId,
            where,
            keyPath,
            operator,
            value
        );

        return { path: keyPath, operator, negate, value: checked };
    }

    private static checkValue(
        fieldId: string,
        where: unknown,
        path: string[],
        operator: SearchableJsonOperator,
        value: unknown
    ): SearchableJsonValue {
        const key = path.join(".");

        if (operator === "in" || operator === "between") {
            if (!Array.isArray(value)) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    where,
                    `The "${operator}" operator on "${fieldId}.${key}" takes an array.`
                );
            }
            if (operator === "in" && value.length > MAX_IN_VALUES) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    where,
                    `The "in" operator on "${fieldId}.${key}" takes at most ${MAX_IN_VALUES} values.`
                );
            }
            if (operator === "between" && value.length !== BETWEEN_VALUES) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    where,
                    `The "between" operator on "${fieldId}.${key}" takes exactly ${BETWEEN_VALUES} values.`
                );
            }
            const items: SearchableJsonScalar[] = [];
            for (const item of value) {
                const scalar = SearchableJsonCondition.assertScalar(fieldId, where, key, item);
                if (operator === "between") {
                    SearchableJsonCondition.assertOrdered(fieldId, where, key, operator, scalar);
                }
                items.push(scalar);
            }
            return items;
        }

        const scalar = SearchableJsonCondition.assertScalar(fieldId, where, key, value);
        if (operator === "contains" || operator === "startsWith") {
            if (typeof scalar !== "string") {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    where,
                    `The "${operator}" operator on "${fieldId}.${key}" takes a string.`
                );
            }
        }
        if (operator === "gt" || operator === "gte" || operator === "lt" || operator === "lte") {
            SearchableJsonCondition.assertOrdered(fieldId, where, key, operator, scalar);
        }
        return scalar;
    }

    private static assertOrdered(
        fieldId: string,
        where: unknown,
        key: string,
        operator: SearchableJsonOperator,
        value: SearchableJsonScalar
    ): void {
        if (typeof value === "number" || typeof value === "string") {
            return;
        }
        throw SearchableJsonCondition.invalid(
            fieldId,
            where,
            `The "${operator}" operator on "${fieldId}.${key}" takes numbers or strings.`
        );
    }

    private static assertScalar(
        fieldId: string,
        where: unknown,
        key: string,
        value: unknown
    ): SearchableJsonScalar {
        if (value === null || typeof value === "string" || typeof value === "boolean") {
            return value;
        }
        if (typeof value === "number" && Number.isFinite(value)) {
            return value;
        }
        throw SearchableJsonCondition.invalid(
            fieldId,
            where,
            `The value of "${fieldId}.${key}" must be a string, a finite number, a boolean or null.`
        );
    }

    private static assertSegment(
        fieldId: string,
        where: unknown,
        segment: string,
        path: string[]
    ): void {
        const key = path.join(".");
        if (segment.length < 1 || segment.length > MAX_SEGMENT_LENGTH) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                where,
                `A key segment of "${fieldId}.${key}" must be 1 to ${MAX_SEGMENT_LENGTH} characters long.`
            );
        }
        if (!SEGMENT_PATTERN.test(segment)) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                where,
                `A key segment of "${fieldId}.${key}" may only contain letters, digits, "_" and "-".`
            );
        }
        if (FORBIDDEN_SEGMENTS.includes(segment)) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                where,
                `The key segment "${segment}" of "${fieldId}.${key}" is not allowed.`
            );
        }
    }

    private static isPlainObject(value: unknown): value is Record<string, unknown> {
        if (typeof value !== "object" || value === null) {
            return false;
        }
        const prototype = Object.getPrototypeOf(value);
        return prototype === Object.prototype || prototype === null;
    }

    private static invalid(
        fieldId: string,
        value: unknown,
        message: string
    ): InvalidWhereConditionError {
        return new InvalidWhereConditionError(message, { [fieldId]: value });
    }
}
