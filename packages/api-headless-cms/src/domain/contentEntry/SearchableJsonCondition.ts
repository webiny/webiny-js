import { InvalidWhereConditionError } from "~/domain/contentEntry/errors/InvalidWhereConditionError.js";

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
const MAX_STRING_LENGTH = 256;
const MAX_DESCRIBED_LENGTH = 100;
const UNSAFE_DISPLAY_CHARACTERS =
    /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g;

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

    /**
     * The operator goes on the key, never on the field: the keys are unknown to the GraphQL schema,
     * so only the inner form can carry one. Every storage throws this same error.
     */
    public static assertNoFieldOperator(fieldId: string, operator: string, negate: boolean): void {
        if (operator === "eq" && !negate) {
            return;
        }
        throw SearchableJsonCondition.invalid(
            fieldId,
            "",
            `Put the operator on the key, for example \`${fieldId}: { title_contains: ... }\`.`
        );
    }

    public static from(fieldId: string, value: unknown): SearchableJsonCondition {
        if (!SearchableJsonCondition.isPlainObject(value)) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                "",
                `The searchable JSON field "${fieldId}" takes an object. Put the operator on the key, for example "${fieldId}: { title_contains: ... }".`
            );
        }

        const leaves: SearchableJsonLeaf[] = [];
        const keyCount: KeyCount = { value: 0 };
        SearchableJsonCondition.collect(fieldId, value, [], leaves, keyCount);
        return new SearchableJsonCondition(leaves);
    }

    private static collect(
        fieldId: string,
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
                    key,
                    `The searchable JSON field "${fieldId}" takes at most ${MAX_KEYS} keys.`
                );
            }

            const segments = key.split(".");
            const path = [...parent, ...segments];
            const child = node[key];

            if (path.length > MAX_PATH_SEGMENTS) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    path.join("."),
                    `The searchable JSON field "${fieldId}" has a key path with more than ${MAX_PATH_SEGMENTS} segments.`
                );
            }
            for (let index = 0; index < path.length; index++) {
                SearchableJsonCondition.assertSegment(fieldId, path, index);
            }

            if (SearchableJsonCondition.isPlainObject(child)) {
                SearchableJsonCondition.collect(fieldId, child, path, leaves, keyCount);
                continue;
            }

            if (child === undefined) {
                continue;
            }

            leaves.push(SearchableJsonCondition.createLeaf(fieldId, path, child));
        }
    }

    private static createLeaf(fieldId: string, path: string[], value: unknown): SearchableJsonLeaf {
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

        for (let index = 0; index < keyPath.length; index++) {
            SearchableJsonCondition.assertSegment(fieldId, keyPath, index);
        }

        const checked = SearchableJsonCondition.checkValue(fieldId, keyPath, operator, value);

        return { path: keyPath, operator, negate, value: checked };
    }

    private static checkValue(
        fieldId: string,
        path: string[],
        operator: SearchableJsonOperator,
        value: unknown
    ): SearchableJsonValue {
        const key = path.join(".");
        const label = `${fieldId}.${SearchableJsonCondition.describe(key)}`;

        if (operator === "in" || operator === "between") {
            if (!Array.isArray(value)) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    key,
                    `The "${operator}" operator on "${label}" takes an array.`
                );
            }
            if (operator === "in" && value.length > MAX_IN_VALUES) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    key,
                    `The "in" operator on "${label}" takes at most ${MAX_IN_VALUES} values.`
                );
            }
            if (operator === "between" && value.length !== BETWEEN_VALUES) {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    key,
                    `The "between" operator on "${label}" takes exactly ${BETWEEN_VALUES} values.`
                );
            }
            const items: SearchableJsonScalar[] = [];
            for (const item of value) {
                const scalar = SearchableJsonCondition.assertScalar(fieldId, key, item);
                if (operator === "in" && scalar === null) {
                    throw SearchableJsonCondition.invalid(
                        fieldId,
                        key,
                        `The "in" operator on "${label}" does not take null values.`
                    );
                }
                if (operator === "between") {
                    SearchableJsonCondition.assertOrdered(fieldId, key, operator, scalar);
                }
                items.push(scalar);
            }
            return items;
        }

        const scalar = SearchableJsonCondition.assertScalar(fieldId, key, value);
        if (operator === "contains" || operator === "startsWith") {
            if (typeof scalar !== "string") {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    key,
                    `The "${operator}" operator on "${label}" takes a string.`
                );
            }
            if (scalar.trim() === "") {
                throw SearchableJsonCondition.invalid(
                    fieldId,
                    key,
                    `The "${operator}" operator on "${label}" takes a non-empty string.`
                );
            }
        }
        if (operator === "gt" || operator === "gte" || operator === "lt" || operator === "lte") {
            SearchableJsonCondition.assertOrdered(fieldId, key, operator, scalar);
        }
        return scalar;
    }

    private static assertOrdered(
        fieldId: string,
        key: string,
        operator: SearchableJsonOperator,
        value: SearchableJsonScalar
    ): void {
        if (typeof value === "number" || typeof value === "string") {
            return;
        }
        throw SearchableJsonCondition.invalid(
            fieldId,
            key,
            `The "${operator}" operator on "${fieldId}.${SearchableJsonCondition.describe(key)}" takes numbers or strings.`
        );
    }

    private static assertScalar(
        fieldId: string,
        key: string,
        value: unknown
    ): SearchableJsonScalar {
        const label = `${fieldId}.${SearchableJsonCondition.describe(key)}`;
        if (typeof value === "string" && value.length > MAX_STRING_LENGTH) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                key,
                `A string value of "${label}" takes at most ${MAX_STRING_LENGTH} characters.`
            );
        }
        if (value === null || typeof value === "string" || typeof value === "boolean") {
            return value;
        }
        if (typeof value === "number" && Number.isFinite(value)) {
            return value;
        }
        throw SearchableJsonCondition.invalid(
            fieldId,
            key,
            `The value of "${label}" must be a string, a finite number, a boolean or null.`
        );
    }

    private static assertSegment(fieldId: string, path: string[], position: number): void {
        const segment = path[position];
        const key = path.join(".");
        const index = position + 1;
        const described = SearchableJsonCondition.describe(segment);
        if (segment.length < 1 || segment.length > MAX_SEGMENT_LENGTH) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                key,
                `Key segment ${index} ("${described}") of "${fieldId}" must be 1 to ${MAX_SEGMENT_LENGTH} characters long.`
            );
        }
        if (!SEGMENT_PATTERN.test(segment)) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                key,
                `Key segment ${index} ("${described}") of "${fieldId}" may only contain letters, digits, "_" and "-".`
            );
        }
        if (FORBIDDEN_SEGMENTS.includes(segment)) {
            throw SearchableJsonCondition.invalid(
                fieldId,
                key,
                `The key segment ${index} ("${described}") of "${fieldId}" is not allowed.`
            );
        }
    }

    /**
     * Caller text is shortened and stripped of control characters before it goes into a message
     * or the error data, so a huge key cannot flood or forge log lines.
     */
    private static describe(text: string): string {
        return text.replace(UNSAFE_DISPLAY_CHARACTERS, "").slice(0, MAX_DESCRIBED_LENGTH);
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
        key: string,
        message: string
    ): InvalidWhereConditionError {
        return new InvalidWhereConditionError(message, {
            fieldId,
            key: SearchableJsonCondition.describe(key)
        });
    }
}
