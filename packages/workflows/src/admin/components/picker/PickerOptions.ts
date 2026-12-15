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

    static limit(options: PickerOption[]): LimitedPickerOptions {
        if (options.length <= PickerOptions.LIMIT) {
            return { options, hasMore: false };
        }
        return { options: options.slice(0, PickerOptions.LIMIT), hasMore: true };
    }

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

    static chosenEntry(option: PickerOption): string {
        return JSON.stringify([option.id, option.label, option.warning]);
    }

    static emptyMessage(query: string): string {
        if (query === "") {
            return "No results.";
        }
        return `Nothing matches “${query}”.`;
    }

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

    private static commandOption(option: PickerOption): PickerCommandOption {
        const disabled = option.disabled || option.warning === PICKER_UNKNOWN_ITEM_WARNING;
        return { label: option.label, value: option.id, disabled, item: option };
    }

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
