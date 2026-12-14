import type { QueryField } from "./QueryField.js";
import type { ConditionValue } from "./QueryRow.js";
import type { ValueInputKind } from "./ValueInputKind.js";

/** The value input of a condition row: which input a field and operator take, and its value. */
export class ConditionInput {
    /** At most this many values in an `in` / `not_in` list. */
    static readonly MAX_LIST_VALUES = 50;

    private static readonly NUMBER_TEXT = /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;
    private static readonly LIST_OPERATORS = ["in", "not_in"];
    private static readonly PAIR_OPERATORS = ["between", "not_between"];
    private static readonly DATE_RANGE_OPERATORS = ["lt", "lte", "gt", "gte"];

    /** Which value input a field and operator take. */
    static kindOf(field: QueryField, operator: string): ValueInputKind {
        if (operator === "empty" || operator === "not_empty") {
            return "none";
        }
        if (ConditionInput.LIST_OPERATORS.includes(operator)) {
            if (field.valueType === "choice") {
                return "choiceList";
            }
            return field.valueType === "number" ? "numberList" : "textList";
        }
        if (ConditionInput.PAIR_OPERATORS.includes(operator)) {
            return "numberPair";
        }
        if (field.valueType === "date") {
            return ConditionInput.DATE_RANGE_OPERATORS.includes(operator) ? "date" : "dateTime";
        }
        if (field.valueType === "dateOnly") {
            return "date";
        }
        return field.valueType;
    }

    /**
     * The typed server value of an input, or `undefined` when the input gives none (the row is then
     * not filled). "is empty" / "is not empty" always give `null`.
     */
    static toValue(
        field: QueryField,
        operator: string,
        input: unknown
    ): ConditionValue | undefined {
        const kind = ConditionInput.kindOf(field, operator);
        switch (kind) {
            case "none":
                return null;
            case "number":
                return ConditionInput.toNumber(input);
            case "boolean":
                return ConditionInput.toBoolean(input);
            case "choice": {
                const text = ConditionInput.toText(input);
                return text === undefined ? undefined : ConditionInput.toChoice(field, text);
            }
            case "choiceList":
                return ConditionInput.toChoiceList(field, input);
            case "textList": {
                const texts = ConditionInput.toTexts(input);
                return texts.length > 0 ? texts : undefined;
            }
            case "numberList":
                return ConditionInput.toNumbers(input);
            case "numberPair":
                return ConditionInput.toPair(input);
            default:
                return ConditionInput.toText(input);
        }
    }

    /** The value in the shape its input takes: a string, a string list or a string pair. */
    static fromValue(field: QueryField, operator: string, value: ConditionValue): unknown {
        const kind = ConditionInput.kindOf(field, operator);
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
                return ConditionInput.textOf(value);
        }
    }

    private static toNumber(input: unknown): number | undefined {
        if (typeof input === "number") {
            return Number.isFinite(input) ? input : undefined;
        }
        if (typeof input !== "string") {
            return undefined;
        }
        const text = input.trim();
        if (!ConditionInput.NUMBER_TEXT.test(text)) {
            return undefined;
        }
        const value = Number(text);
        return Number.isFinite(value) ? value : undefined;
    }

    private static toText(input: unknown): string | undefined {
        if (typeof input !== "string" || input === "") {
            return undefined;
        }
        return input;
    }

    /** The option's typed value for a picked string; an unknown string stays as it is (a kept value). */
    private static toChoice(field: QueryField, input: string): string | number | boolean {
        const option = field.options?.find(item => String(item.value) === input);
        return option ? option.value : input;
    }

    private static toTexts(input: unknown): string[] {
        if (!Array.isArray(input)) {
            return [];
        }
        const texts: string[] = [];
        for (const item of input) {
            if (typeof item === "string" && item !== "") {
                texts.push(item);
            }
        }
        return texts.slice(0, ConditionInput.MAX_LIST_VALUES);
    }

    private static toNumbers(input: unknown): number[] | undefined {
        const numbers: number[] = [];
        for (const text of ConditionInput.toTexts(input)) {
            const value = ConditionInput.toNumber(text);
            if (value === undefined) {
                return undefined;
            }
            numbers.push(value);
        }
        return numbers.length > 0 ? numbers : undefined;
    }

    private static toChoiceList(
        field: QueryField,
        input: unknown
    ): Array<string | number> | undefined {
        const values: Array<string | number> = [];
        for (const text of ConditionInput.toTexts(input)) {
            const value = ConditionInput.toChoice(field, text);
            if (typeof value !== "boolean") {
                values.push(value);
            }
        }
        return values.length > 0 ? values : undefined;
    }

    private static toPair(input: unknown): [number, number] | undefined {
        if (!Array.isArray(input) || input.length !== 2) {
            return undefined;
        }
        const from = ConditionInput.toNumber(input[0]);
        const to = ConditionInput.toNumber(input[1]);
        if (from === undefined || to === undefined) {
            return undefined;
        }
        return [from, to];
    }

    private static toBoolean(input: unknown): boolean | undefined {
        if (input === "true" || input === true) {
            return true;
        }
        if (input === "false" || input === false) {
            return false;
        }
        return undefined;
    }

    private static textOf(value: ConditionValue): string {
        if (value === null || Array.isArray(value)) {
            return "";
        }
        return String(value);
    }
}
