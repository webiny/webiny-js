import React from "react";
import { useMemo } from "react";
import { Button } from "@webiny/admin-ui";
import { Toast } from "@webiny/admin-ui";
import { useToast } from "@webiny/admin-ui";
import type { EditorNotifier } from "~/admin/presentation/MenuEditor/EditorNotifier.js";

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
            errorWithAction: (message, action) => {
                toast.showWarningToast({
                    title: message,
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
