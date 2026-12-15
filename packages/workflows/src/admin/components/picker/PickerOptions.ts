import type { PickerOption } from "./PickerOption.js";
import { PICKER_ANY_VALUE } from "./pickerTexts.js";
import { PICKER_MORE_MATCHES_TEXT } from "./pickerTexts.js";
import { PICKER_UNKNOWN_ITEM_LABEL } from "./pickerTexts.js";
import { PICKER_UNKNOWN_ITEM_WARNING } from "./pickerTexts.js";

export interface LimitedPickerOptions {
    options: PickerOption[];
    hasMore: boolean;
}

export interface PickerCommandOption {
    label: string;
    value: string;
    disabled?: boolean;
    item?: PickerOption;
}

export class PickerOptions {
    static readonly LIMIT = 50;

    private static readonly MORE_MATCHES_VALUE_PREFIX = "picker-more-matches:";

    // At most 50 options are visible (design UI-3); `hasMore` says some were cut.
    static limit(options: PickerOption[]): LimitedPickerOptions {
        if (options.length <= PickerOptions.LIMIT) {
            return { options, hasMore: false };
        }
        return { options: options.slice(0, PickerOptions.LIMIT), hasMore: true };
    }

    /*
     * The options the admin-ui list shows: the clear row when `anyLabel` is given, then the chosen
     * items that the current search does not contain (so a chip or the input keeps its label), then the
     * search results, then, when the search was cut, a disabled line with the "More matches" hint. The
     * list (cmdk 1.1.1) filters its items by the typed text with a fuzzy score of `value` plus keywords,
     * and a constant value scores 0 and disappears while typing, so the hint's value ends with the
     * query. This relies on cmdk's scoring; a sturdier fix (`forceMount` or `shouldFilter` through
     * admin-ui) is an admin-ui change. The clear row's label is its keyword (admin-ui adds it), so it
     * is found by typing it and hidden by typing something else.
     */
    static commandOptions(
        chosen: PickerOption[],
        shown: PickerOption[],
        hasMore: boolean,
        query: string,
        anyLabel: string | null = null
    ): PickerCommandOption[] {
        const ids = shown.map(option => option.id);
        const shownIds = new Set(ids);
        const missing = chosen.filter(option => !shownIds.has(option.id));
        const commandOptions = [...missing, ...shown].map(PickerOptions.commandOption);

        if (anyLabel !== null) {
            const anyOption = PickerOptions.anyOption(anyLabel);
            const anyCommandOption = PickerOptions.commandOption(anyOption);
            commandOptions.unshift(anyCommandOption);
        }

        if (hasMore) {
            const value = `${PickerOptions.MORE_MATCHES_VALUE_PREFIX}${query}`;
            commandOptions.push({ label: PICKER_MORE_MATCHES_TEXT, value, disabled: true });
        }

        return commandOptions;
    }

    // What the admin-ui picker shows for a chosen item: its id, label and warning as one string.
    static chosenEntry(option: PickerOption): string {
        return JSON.stringify([option.id, option.label, option.warning]);
    }

    /*
     * The admin-ui list keeps the last empty message it was given when a prop turns `undefined`, so
     * with no search text this returns the library's own default text ("No results.") explicitly.
     */
    static emptyMessage(query: string): string {
        if (query === "") {
            return "No results.";
        }
        return `Nothing matches “${query}”.`;
    }

    /*
     * The option of every chosen id, in order: the `selected` item with that id (it keeps its label
     * when a search narrows the list), else the search result with that id, else an unknown item.
     */
    static resolveSelection(
        ids: string[],
        selected: PickerOption[],
        options: PickerOption[]
    ): PickerOption[] {
        return ids.map(id => {
            const known = selected.find(option => option.id === id);
            if (known) {
                return known;
            }
            const found = options.find(option => option.id === id);
            if (found) {
                return found;
            }
            return {
                id,
                label: PICKER_UNKNOWN_ITEM_LABEL,
                description: null,
                warning: PICKER_UNKNOWN_ITEM_WARNING,
                muted: false,
                disabled: false,
                icon: null,
                note: null
            };
        });
    }

    // An unknown item is listed (so the input finds its label) but cannot be picked again, and neither can a disabled option.
    private static commandOption(option: PickerOption): PickerCommandOption {
        const disabled = option.disabled || option.warning === PICKER_UNKNOWN_ITEM_WARNING;
        return { label: option.label, value: option.id, disabled, item: option };
    }

    // The clear row (R307): no description, warning, flag, icon or note.
    private static anyOption(label: string): PickerOption {
        return {
            id: PICKER_ANY_VALUE,
            label,
            description: null,
            warning: null,
            muted: false,
            disabled: false,
            icon: null,
            note: null
        };
    }
}
