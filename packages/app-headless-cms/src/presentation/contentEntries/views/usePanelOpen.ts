import { useCallback } from "react";
import { useLocalStorage } from "@webiny/app";
import { useLocalStorageValue } from "@webiny/app";

/**
 * Open state of an entry editor side panel, kept in local storage so it survives opening
 * another entry. Until the user toggles it, the panel is `defaultOpen`.
 */
export const usePanelOpen = (
    key: string,
    defaultOpen = true
): [boolean, (open: boolean) => void] => {
    const localStorage = useLocalStorage();
    const storageKey = `${key}/open`;
    const stored = useLocalStorageValue<boolean>(storageKey);
    const open = stored ?? defaultOpen;

    const setOpen = useCallback(
        (value: boolean) => localStorage.set(storageKey, value),
        [localStorage, storageKey]
    );

    return [open, setOpen];
};
