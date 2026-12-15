import type { UrlTemplateValue } from "./types.js";

/** A date a URL template placeholder renders, formatted in UTC. */
export class UrlTemplateDate {
    /** The tokens a date format is made of. */
    static readonly TOKENS: readonly string[] = ["YYYY", "MM", "DD", "HH"];

    private static readonly ISO_DATE =
        /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?)?$/;

    private constructor(private readonly date: Date) {}

    /** Returns `undefined` for an invalid date or a value that is not an ISO date. */
    static from(value: UrlTemplateValue): UrlTemplateDate | undefined {
        if (value instanceof Date) {
            return Number.isNaN(value.getTime()) ? undefined : new UrlTemplateDate(value);
        }
        const match = UrlTemplateDate.ISO_DATE.exec(String(value).trim());
        if (!match) {
            return undefined;
        }
        const [, y, mo, d, h = "0", mi = "0", s = "0", ms = "0", zone] = match;
        const year = Number(y);
        const month = Number(mo);
        const day = Number(d);
        const hour = Number(h);
        const minute = Number(mi);
        const second = Number(s);
        if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) {
            return undefined;
        }
        const calendarTime = Date.UTC(year, month - 1, day);
        const calendar = new Date(calendarTime);
        calendar.setUTCFullYear(year);
        if (calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day) {
            return undefined;
        }
        let offsetMinutes = 0;
        if (zone && zone !== "Z") {
            const hoursPart = zone.slice(1, 3);
            const minutesPart = zone.slice(4, 6);
            const offsetHours = Number(hoursPart);
            const offsetMins = Number(minutesPart);
            if (offsetHours > 23 || offsetMins > 59) {
                return undefined;
            }
            offsetMinutes = (zone[0] === "-" ? -1 : 1) * (offsetHours * 60 + offsetMins);
        }
        const milliseconds = Number(ms.padEnd(3, "0"));
        const utcTime = Date.UTC(year, month - 1, day, hour, minute, second, milliseconds);
        const time = new Date(utcTime);
        time.setUTCFullYear(year);
        const shiftedTime = time.getTime() - offsetMinutes * 60000;
        return new UrlTemplateDate(new Date(shiftedTime));
    }

    /** Formats the date in UTC. The format was already validated by `UrlTemplateParser`. */
    format(format: string): string {
        let output = "";
        let index = 0;
        while (index < format.length) {
            const token = UrlTemplateDate.TOKENS.find(t => format.startsWith(t, index));
            if (token) {
                output += this.tokenValue(token);
                index += token.length;
            } else {
                output += format[index];
                index += 1;
            }
        }
        return output;
    }

    private tokenValue(token: string): string {
        switch (token) {
            case "YYYY":
                return UrlTemplateDate.pad(this.date.getUTCFullYear(), 4);
            case "MM":
                return UrlTemplateDate.pad(this.date.getUTCMonth() + 1, 2);
            case "DD":
                return UrlTemplateDate.pad(this.date.getUTCDate(), 2);
            default:
                return UrlTemplateDate.pad(this.date.getUTCHours(), 2);
        }
    }

    private static pad(value: number, length: number): string {
        return String(value).padStart(length, "0");
    }
}
