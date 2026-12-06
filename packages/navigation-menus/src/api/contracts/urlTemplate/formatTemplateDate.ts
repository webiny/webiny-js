const TOKENS = ["YYYY", "MM", "DD", "HH"];

function pad(value: number, length: number): string {
    return String(value).padStart(length, "0");
}

function tokenValue(token: string, date: Date): string {
    switch (token) {
        case "YYYY":
            return pad(date.getUTCFullYear(), 4);
        case "MM":
            return pad(date.getUTCMonth() + 1, 2);
        case "DD":
            return pad(date.getUTCDate(), 2);
        default:
            return pad(date.getUTCHours(), 2);
    }
}

/**
 * Formats a date in UTC. The format was already validated by `parseUrlTemplate`.
 */
export function formatTemplateDate(date: Date, format: string): string {
    let output = "";
    let index = 0;
    while (index < format.length) {
        const token = TOKENS.find(t => format.startsWith(t, index));
        if (token) {
            output += tokenValue(token, date);
            index += token.length;
        } else {
            output += format[index];
            index += 1;
        }
    }
    return output;
}
