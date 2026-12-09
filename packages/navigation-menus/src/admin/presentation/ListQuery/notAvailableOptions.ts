import type { SelectOptionDto } from "@webiny/admin-ui";

// Placeholder (Decision 8).
const NOT_AVAILABLE = "(not available)";

/** The options plus "<value> (not available)" for each kept value they cannot show. */
export const notAvailableOptions = (
    options: SelectOptionDto[],
    values: string[]
): SelectOptionDto[] => {
    const result = [...options];
    for (const value of values) {
        if (value === "" || result.some(option => option.value === value)) {
            continue;
        }
        result.push({ label: `${value} ${NOT_AVAILABLE}`, value });
    }
    return result;
};
