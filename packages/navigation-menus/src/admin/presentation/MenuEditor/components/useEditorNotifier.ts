import { useMemo } from "react";
import { useToast } from "@webiny/admin-ui";
import type { EditorNotifier } from "../EditorNotifier.js";

/** The editor's toasts and clipboard (the presenter holds no browser globals). */
export const useEditorNotifier = (): EditorNotifier => {
    const toast = useToast();

    return useMemo<EditorNotifier>(
        () => ({
            success: message => {
                toast.showSuccessToast({ title: message });
            },
            error: message => {
                toast.showWarningToast({ title: message });
            },
            info: (title, message) => {
                toast.showToast({ title, description: message });
            },
            copyText: text => navigator.clipboard.writeText(text)
        }),
        [toast]
    );
};
