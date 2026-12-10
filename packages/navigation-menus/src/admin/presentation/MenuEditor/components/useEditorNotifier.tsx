import React, { useMemo } from "react";
import { Button, Toast, useToast } from "@webiny/admin-ui";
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
            infoWithAction: (title, message, action) => {
                toast.showToast({
                    title,
                    description: message,
                    actions: (
                        <Toast.Actions>
                            <Button
                                variant={"secondary"}
                                size={"sm"}
                                text={action.text}
                                onClick={() => action.onClick()}
                            />
                        </Toast.Actions>
                    )
                });
            },
            copyText: text => navigator.clipboard.writeText(text)
        }),
        [toast]
    );
};
