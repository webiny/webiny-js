import type { QueryField } from "./QueryField.js";
import type { ConditionValue } from "./QueryRow.js";
import { valueInputKind } from "./valueInputKind.js";

/** At most this many values in an `in` / `not_in` list. */
export const MAX_LIST_VALUES = 50;

const NUMBER_TEXT = /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

const toNumber = (input: unknown): number | undefined => {
    if (typeof input === "number") {
        return Number.isFinite(input) ? input : undefined;
    }
    if (typeof input !== "string") {
        return undefined;
    }
    const text = input.trim();
    if (!NUMBER_TEXT.test(text)) {
        return undefined;
    }
    const value = Number(text);
    return Number.isFinite(value) ? value : undefined;
};

const toText = (input: unknown): string | undefined => {
    if (typeof input !== "string" || input === "") {
        return undefined;
    }
    return input;
};

/** The option's typed value for a picked string; an unknown string stays as it is (a kept value). */
const toChoice = (field: QueryField, input: string): string | number | boolean => {
    const option = field.options?.find(item => String(item.value) === input);
    return option ? option.value : input;
};

const toTexts = (input: unknown): string[] => {
    if (!Array.isArray(input)) {
        return [];
    }
    const texts: string[] = [];
    for (const item of input) {
        if (typeof item === "string" && item !== "") {
            texts.push(item);
        }
    }
    return texts.slice(0, MAX_LIST_VALUES);
};

const toNumbers = (input: unknown): number[] | undefined => {
    const numbers: number[] = [];
    for (const text of toTexts(input)) {
        const value = toNumber(text);
        if (value === undefined) {
            return undefined;
        }
        numbers.push(value);
    }
    return numbers.length > 0 ? numbers : undefined;
};

const toChoiceList = (field: QueryField, input: unknown): Array<string | number> | undefined => {
    const values: Array<string | number> = [];
    for (const text of toTexts(input)) {
        const value = toChoice(field, text);
        if (typeof value !== "boolean") {
            values.push(value);
        }
    }
    return values.length > 0 ? values : undefined;
};

const toPair = (input: unknown): [number, number] | undefined => {
    if (!Array.isArray(input) || input.length !== 2) {
        return undefined;
    }
    const from = toNumber(input[0]);
    const to = toNumber(input[1]);
    if (from === undefined || to === undefined) {
        return undefined;
    }
    return [from, to];
};

const toBoolean = (input: unknown): boolean | undefined => {
    if (input === "true" || input === true) {
        return true;
    }
    if (input === "false" || input === false) {
        return false;
    }
    return undefined;
};

/**
 * The typed server value of an input, or `undefined` when the input gives none (the row is then
 * not filled). "is empty" / "is not empty" always give `null`.
 */
export const toConditionValue = (
    field: QueryField,
    operator: string,
    input: unknown
): ConditionValue | undefined => {
    const kind = valueInputKind(field, operator);
    switch (kind) {
        case "none":
            return null;
        case "number":
            return toNumber(input);
        case "boolean":
            return toBoolean(input);
        case "choice": {
            const text = toText(input);
            return text === undefined ? undefined : toChoice(field, text);
        }
        case "choiceList":
            return toChoiceList(field, input);
        case "textList": {
            const texts = toTexts(input);
            return texts.length > 0 ? texts : undefined;
        }
        case "numberList":
            return toNumbers(input);
        case "numberPair":
            return toPair(input);
        default:
            return toText(input);
    }
};

const textOf = (value: ConditionValue): string => {
    if (value === null || Array.isArray(value)) {
        return "";
    }
    return String(value);
};

/** The value in the shape its input takes: a string, a string list or a string pair. */
export const toInputValue = (
    field: QueryField,
    operator: string,
    value: ConditionValue
): unknown => {
    const kind = valueInputKind(field, operator);
    switch (kind) {
        case "none":
            return undefined;
        case "choiceList":
        case "textList":
        case "numberList":
            return Array.isArray(value) ? value.map(String) : [];
        case "numberPair": {
            if (!Array.isArray(value) || value.length !== 2) {
                return ["", ""];
            }
            return [String(value[0]), String(value[1])];
        }
        default:
            return textOf(value);
    }
};
