import { useMemo } from "react";
import { useDocumentEditor } from "~/DocumentEditor/index.js";
import { useBreakpoint } from "~/BaseEditor/hooks/useBreakpoint.js";
import { StylesStore, type ElementBreakpointStyles } from "./StylesStore.js";

/*
 * Store containers, one per editor instance. Element IDs are not unique across documents
 * (duplicated and translated pages keep the IDs of the original page), so a store created
 * for one editor must never be handed to another editor.
 */
const stylesStores = new WeakMap<object, Map<string, StylesStore>>();

export type { ElementBreakpointStyles };

export function useStyles(elementId: string) {
    const editor = useDocumentEditor();
    const { breakpointNames } = useBreakpoint();

    const store = useMemo(() => {
        let editorStores = stylesStores.get(editor);
        if (!editorStores) {
            editorStores = new Map();
            stylesStores.set(editor, editorStores);
        }

        // JSON keeps the parts apart, so a ";" in a breakpoint name can't produce another key.
        const cacheKey = JSON.stringify([elementId, breakpointNames]);
        // Create or get existing store for this element
        let store = editorStores.get(cacheKey);

        if (!store) {
            store = new StylesStore(editor, elementId, breakpointNames);
            editorStores.set(cacheKey, store);
        }

        return store;
    }, [editor, elementId, breakpointNames]);

    return {
        store,
        styles: store.vm.styles,
        metadata: store.vm.metadata,
        inheritanceMap: store.vm.inheritanceMap,
        onChange: store.onChange,
        onPreviewChange: store.onPreviewChange
    };
}
