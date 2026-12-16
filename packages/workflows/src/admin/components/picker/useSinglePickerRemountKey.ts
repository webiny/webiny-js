import { useState } from "react";
import type { PickerOption } from "./PickerOption.js";
import { SinglePickerRemount } from "./SinglePickerRemount.js";

export const useSinglePickerRemountKey = (chosen: PickerOption[]): number => {
    const current = SinglePickerRemount.of(chosen);
    const [shown, setShown] = useState({ remount: current, key: 0 });

    if (shown.remount.signature === current.signature) {
        return shown.key;
    }
    const key = current.isDue(shown.remount) ? shown.key + 1 : shown.key;
    setShown({ remount: current, key });
    return key;
};
