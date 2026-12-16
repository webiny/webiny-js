import type { EntryListWhere } from "./EntryListQuery.js";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const OPERATORS = ["eq", "not", "lt", "lte", "gt", "gte"];

/**
 * A condition on a date-only CMS field with a `YYYY-MM-DD` day. The CMS stores such a value as
 * midnight UTC (`2026-12-11T00:00:00.000Z`), and DynamoDB and SQL compare it as a string, so every
 * operator is written as bounds on the stored value: `eq d` is `gte d` and `lt d+1`, `not d` is
 * `lt d` or `gte d+1`. DynamoDB and SQL also match an entry without a value with `lt`, OpenSearch
 * does not, so every `lt` bound also says `not: null`: an entry without a date matches no day.
 */
export class DateOnlyCondition {
    private constructor(
        private readonly fieldId: string,
        private readonly operator: string,
        private readonly start: string,
        private readonly nextStart: string
    ) {}

    /** A real calendar day written as `YYYY-MM-DD`. */
    static isDay(value: unknown): value is string {
        return DateOnlyCondition.parseDay(value) !== null;
    }

    /** `null` for an operator or a value it does not cover; those are passed through unchanged. */
    static from(fieldId: string, operator: string, value: unknown): DateOnlyCondition | null {
        if (!OPERATORS.includes(operator)) {
            return null;
        }
        const time = DateOnlyCondition.parseDay(value);
        if (time === null) {
            return null;
        }
        const start = new Date(time);
        const nextStart = new Date(time + DAY_MS);
        return new DateOnlyCondition(
            fieldId,
            operator,
            start.toISOString(),
            nextStart.toISOString()
        );
    }

    /** Midnight UTC of the day in milliseconds, or `null` when the value is not a real day. */
    private static parseDay(value: unknown): number | null {
        if (typeof value !== "string" || !DAY.test(value)) {
            return null;
        }
        const time = Date.parse(`${value}T00:00:00.000Z`);
        if (Number.isNaN(time)) {
            return null;
        }
        const date = new Date(time);
        if (date.toISOString().slice(0, 10) !== value) {
            return null;
        }
        return time;
    }

    toWhere(): EntryListWhere {
        const lt = `${this.fieldId}_lt`;
        const gte = `${this.fieldId}_gte`;
        const not = `${this.fieldId}_not`;
        switch (this.operator) {
            case "eq":
                return { [gte]: this.start, [lt]: this.nextStart };
            case "not":
                return { OR: [{ [lt]: this.start, [not]: null }, { [gte]: this.nextStart }] };
            case "lt":
                return { [lt]: this.start, [not]: null };
            case "lte":
                return { [lt]: this.nextStart, [not]: null };
            case "gt":
                return { [gte]: this.nextStart };
            // `gte`, the last operator `from` accepts.
            default:
                return { [gte]: this.start };
        }
    }
}
