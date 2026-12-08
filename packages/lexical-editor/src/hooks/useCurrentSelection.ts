import { useCallback } from "react";
import { useEffect } from "react";
import { useState } from "react";
import type { RangeSelection } from "lexical";
import type { NodeSelection } from "lexical";
import { $getSelection } from "lexical";
import { $isRangeSelection } from "lexical";
import { $isNodeSelection } from "lexical";
import { useIsMounted } from "./useIsMounted.js";
import { useRichTextEditor } from "~/hooks/useRichTextEditor.js";

export interface CurrentSelection {
    selection: ReturnType<typeof $getSelection>;
    rangeSelection: RangeSelection | null;
    nodeSelection: NodeSelection | null;
}

interface Generator<T> {
    (params: CurrentSelection): T;
}

function getOutput(selection: ReturnType<typeof $getSelection>) {
    return {
        selection,
        rangeSelection: $isRangeSelection(selection) ? selection : null,
        nodeSelection: $isNodeSelection(selection) ? selection : null
    };
}

export function useCurrentSelection() {
    const { editor } = useRichTextEditor();
    const [selection, setSelection] = useState<CurrentSelection>(getOutput(null));
    const isMounted = useIsMounted();

    const storeSelection = useCallback(() => {
        editor.read(() => {
            if (isMounted()) {
                setSelection(getOutput($getSelection()));
            }
        });
    }, [editor]);

    useEffect(() => {
        // On first mount, store current selection.
        storeSelection();

        // Subscribe to editor updates and keep track of the selection.
        return editor.registerUpdateListener(storeSelection);
    }, []);

    return selection;
}

export function useDeriveValueFromSelection<T>(generator: Generator<T>) {
    const { editor } = useRichTextEditor();
    const [value, setValue] = useState<T>(generator(getOutput(null)));
    const isMounted = useIsMounted();

    const generateValue = useCallback(() => {
        editor.read(() => {
            if (isMounted()) {
                setValue(generator(getOutput($getSelection())));
            }
        });
    }, [editor]);

    useEffect(() => {
        // On first mount, generate current value.
        generateValue();

        // Subscribe to editor updates and regenerate the value.
        return editor.registerUpdateListener(generateValue);
    }, []);

    return value;
}
