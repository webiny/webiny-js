import type { PickerOption } from "./PickerOption.js";
import { PickerOptions } from "./PickerOptions.js";

export class SinglePickerRemount {
    private constructor(private readonly option: PickerOption | null) {}

    static of(chosen: PickerOption[]): SinglePickerRemount {
        return new SinglePickerRemount(chosen.length > 0 ? chosen[0] : null);
    }

    get signature(): string {
        return this.option === null ? "" : PickerOptions.chosenEntry(this.option);
    }

    // A different chosen id needs no remount: AutoComplete follows its controlled value.
    isDue(previous: SinglePickerRemount): boolean {
        const before = previous.option;
        const after = this.option;
        if (before === null || after === null || before.id !== after.id) {
            return false;
        }
        return before.label !== after.label || before.warning !== after.warning;
    }
}
