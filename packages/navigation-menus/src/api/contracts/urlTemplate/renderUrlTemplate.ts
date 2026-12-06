import { formatTemplateDate } from "./formatTemplateDate.js";
import { parseUrlTemplate } from "./parseUrlTemplate.js";
import type { UrlTemplateRender, UrlTemplateValue } from "./types.js";

const ISO_DATE =
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?)?$/;

function toDate(value: UrlTemplateValue): Date | undefined {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? undefined : value;
    }
    const match = ISO_DATE.exec(String(value).trim());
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
    const calendar = new Date(Date.UTC(year, month - 1, day));
    calendar.setUTCFullYear(year);
    if (calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day) {
        return undefined;
    }
    let offsetMinutes = 0;
    if (zone && zone !== "Z") {
        const offsetHours = Number(zone.slice(1, 3));
        const offsetMins = Number(zone.slice(4, 6));
        if (offsetHours > 23 || offsetMins > 59) {
            return undefined;
        }
        offsetMinutes = (zone[0] === "-" ? -1 : 1) * (offsetHours * 60 + offsetMins);
    }
    const time = new Date(
        Date.UTC(year, month - 1, day, hour, minute, second, Number(ms.padEnd(3, "0")))
    );
    time.setUTCFullYear(year);
    return new Date(time.getTime() - offsetMinutes * 60000);
}

export function renderUrlTemplate(
    template: string,
    values: Record<string, UrlTemplateValue>
): UrlTemplateRender {
    const parsed = parseUrlTemplate(template);
    if (parsed.errors.length > 0) {
        return { reason: "invalidTemplate" };
    }

    let url = "";
    for (const part of parsed.parts) {
        if (part.type === "literal") {
            url += part.text;
            continue;
        }
        const { key, format } = part.placeholder;
        const value = Object.hasOwn(values, key) ? values[key] : undefined;
        if (value === null || value === undefined || String(value).trim() === "") {
            return { reason: "missingValue", key };
        }
        if (format) {
            const date = toDate(value);
            if (!date) {
                return { reason: "invalidDate", key };
            }
            url += formatTemplateDate(date, format);
        } else {
            const text = String(value);
            if (text.trim() === "." || text.trim() === ".." || !text.isWellFormed()) {
                return { reason: "invalidValue", key };
            }
            url += encodeURIComponent(text);
        }
    }
    return { url };
}
