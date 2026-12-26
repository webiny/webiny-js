import { useState } from "react";
import type { PickerOption } from "./PickerOption.js";
import { PickerOptions } from "./PickerOptions.js";

export const usePickerRemountKey = (chosen: PickerOption[]): number => {
    const entries = chosen.map(PickerOptions.chosenEntry);
    const signature = entries.join(",");
    const [shown, setShown] = useState({ signature, entries, key: 0 });

    if (shown.signature !== signature) {
        const lost = shown.entries.some(entry => !entries.includes(entry));
        const key = lost ? shown.key + 1 : shown.key;
        setShown({ signature, entries, key });
        return key;
    }

    return shown.key;
};
