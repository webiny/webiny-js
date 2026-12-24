import type { SelectOptionDto } from "@webiny/admin-ui";

export class NotAvailableOption {
    private static readonly NOT_AVAILABLE = "(not available)";

    public static label(text: string): string {
        return `${text} ${NotAvailableOption.NOT_AVAILABLE}`;
    }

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
