import { useEffect } from "react";
import { useRef } from "react";

export const usePickerSearchReset = (remountKey: number, query: string, reset: () => void) => {
    const shownKey = useRef(remountKey);

    useEffect(() => {
        if (shownKey.current === remountKey) {
            return;
        }
        shownKey.current = remountKey;
        if (query !== "") {
            reset();
        }
    }, [remountKey]);
};
