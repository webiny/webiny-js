import { useEffect, useRef } from "react";
import { useRouter } from "@webiny/app/router.js";
import { useDialogs } from "@webiny/app-admin/components/Dialogs/useDialogs.js";

// Placeholders (Decision 5).
const LEAVE_TITLE = "Leave without saving?";
const LEAVE_CONTENT = "Your changes to this menu will be lost.";
const LEAVE_ACCEPT = "Leave";
const LEAVE_CANCEL = "Stay";

/*
 * Guards a dirty editor (`app-workflows/.../components/useLeaveGuard.ts`): route transitions,
 * the language switch and a revision "Open" included, ask first, and `beforeunload` raises the
 * browser's own prompt. The transition guard is registered only while dirty: the router blocks
 * with history's `block`, which adds a `beforeunload` prompt for as long as any blocker exists.
 */
export const useEditorLeaveGuard = (dirty: boolean, content: string = LEAVE_CONTENT): void => {
    const router = useRouter();
    const dialogs = useDialogs();

    const routerRef = useRef(router);
    routerRef.current = router;
    const dialogsRef = useRef(dialogs);
    dialogsRef.current = dialogs;
    const dirtyRef = useRef(dirty);
    dirtyRef.current = dirty;
    const contentRef = useRef(content);
    contentRef.current = content;

    useEffect(() => {
        if (!dirty) {
            return;
        }

        return routerRef.current.addTransitionGuard({
            guard: () => dirtyRef.current,
            onBlocked: () => {
                let accepted = false;
                dialogsRef.current.showDialog({
                    title: LEAVE_TITLE,
                    content: contentRef.current,
                    acceptLabel: LEAVE_ACCEPT,
                    cancelLabel: LEAVE_CANCEL,
                    onAccept: () => {
                        accepted = true;
                        routerRef.current.confirmTransition();
                    },
                    // The admin dialogs also call `onClose` after `onAccept`.
                    onClose: () => {
                        if (!accepted) {
                            routerRef.current.cancelTransition();
                        }
                    }
                });
            }
        });
    }, [dirty]);

    useEffect(() => {
        if (!dirty) {
            return;
        }

        const onBeforeUnload = (event: BeforeUnloadEvent): void => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", onBeforeUnload);
        return () => {
            window.removeEventListener("beforeunload", onBeforeUnload);
        };
    }, [dirty]);
};
