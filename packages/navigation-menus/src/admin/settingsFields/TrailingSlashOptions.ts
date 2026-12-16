export interface TrailingSlashOption {
    label: string;
    value: string;
}

/** The trailing slash choices; the select and the value labels both read them. */
export const TRAILING_SLASH_OPTIONS: TrailingSlashOption[] = [
    { label: "Keep as built", value: "leave" },
    { label: "Always add", value: "add" },
    { label: "Always remove", value: "remove" }
];

const TRAILING_SLASH_ENTRIES = TRAILING_SLASH_OPTIONS.map(option => [option.value, option.label]);

/** Value to label, for the texts that print a trailing slash value. */
export const TRAILING_SLASH_LABELS: Record<string, string> =
    Object.fromEntries(TRAILING_SLASH_ENTRIES);
