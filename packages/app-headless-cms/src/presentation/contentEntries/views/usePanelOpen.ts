import { useCallback } from "react";
import { useLocalStorage } from "@webiny/app";
import { useLocalStorageValue } from "@webiny/app";

/**
 * Open state of an entry editor side panel, kept in local storage so it survives opening
 * another entry. Panels start open.
 */
export const usePanelOpen = (key: string): [boolean, (open: boolean) => void] => {
    const localStorage = useLocalStorage();
    const storageKey = `${key}/open`;
    const open = useLocalStorageValue<boolean>(storageKey) !== false;

    const setOpen = useCallback(
        (value: boolean) => localStorage.set(storageKey, value),
        [localStorage, storageKey]
    );

    return [open, setOpen];
};
