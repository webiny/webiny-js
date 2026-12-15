import type { SelectOptionDto } from "@webiny/admin-ui";

/** A kept value an input cannot offer any more, shown as "<text> (not available)". */
export class NotAvailableOption {
    private static readonly NOT_AVAILABLE = "(not available)";

    public static label(text: string): string {
        return `${text} ${NotAvailableOption.NOT_AVAILABLE}`;
    }

    /** The options plus "<value> (not available)" for each kept value they cannot show. */
    public static appendTo(options: SelectOptionDto[], values: string[]): SelectOptionDto[] {
        const result = [...options];
        for (const value of values) {
            if (value === "" || result.some(option => option.value === value)) {
                continue;
            }
            const label = NotAvailableOption.label(value);
            result.push({ label, value });
        }
        return result;
    }
}
