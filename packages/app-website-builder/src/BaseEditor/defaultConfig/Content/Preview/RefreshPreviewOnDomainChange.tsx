import { useEffect, useRef } from "react";
import { useDocumentEditor } from "~/DocumentEditor/index.js";
import { Commands } from "~/BaseEditor/index.js";
import { usePreviewDomain } from "../usePreviewDomain.js";

/**
 * Refreshes the preview when its domain changes, whatever changed it: the address bar's domain menu,
 * the sample frontend actions, or another tab. The new URL alone would reload the iframe; the refresh
 * also shows the loader and clears the old page's overlays. The first domain needs no refresh: the
 * preview starts out loading.
 */
export const RefreshPreviewOnDomainChange = () => {
    const editor = useDocumentEditor();
    const { previewDomain } = usePreviewDomain();
    const previousDomain = useRef(previewDomain);

    useEffect(() => {
        const previous = previousDomain.current;
        previousDomain.current = previewDomain;

        if (!previous || !previewDomain || previous === previewDomain) {
            return;
        }
        editor.executeCommand(Commands.RefreshPreview);
    }, [previewDomain]);

    return null;
};
