import type React from "react";
import type { SelectOptionDto } from "./SelectOptionDto.js";

export class SelectOption {
    private readonly _label: string;
    private readonly _value: string | null;
    private readonly _options: SelectOption[];
    private readonly _disabled: boolean;
    private readonly _separator: boolean;
    private readonly _icon?: React.ReactElement;

    protected constructor(data: {
        label: string;
        value: string | null;
        options: SelectOptionDto[];
        disabled: boolean;
        separator: boolean;
        icon?: React.ReactElement;
    }) {
        this._label = data.label;
        this._value = data.value;
        this._options = data.options.map(option => SelectOption.create(option));
        this._disabled = data.disabled;
        this._separator = data.separator;
        this._icon = data.icon;
    }

    static create(data: SelectOptionDto) {
        return new SelectOption({
            label: data.label,
            value: data.value ?? null,
            options: data.options ?? [],
            disabled: data.disabled ?? false,
            separator: data.separator ?? false,
            icon: data.icon
        });
    }

    static createFromString(value: string) {
        return new SelectOption({
            label: value,
            value: value,
            options: [],
            disabled: false,
            separator: false
        });
    }

    static findIcon(options: SelectOption[], value: string): React.ReactElement | undefined {
        for (const option of options) {
            if (option.value === value) {
                return option.icon;
            }
            const nested = SelectOption.findIcon(option.options, value);
            if (nested) {
                return nested;
            }
        }
        return undefined;
    }

    get label() {
        return this._label;
    }

    get value() {
        return this._value;
    }

    get options() {
        return this._options;
    }

    get disabled() {
        return this._disabled;
    }

    get separator() {
        return this._separator;
    }

    get icon() {
        return this._icon;
    }
}
