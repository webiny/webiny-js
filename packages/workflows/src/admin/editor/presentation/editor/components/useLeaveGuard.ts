import { useEffect } from "react";
import { useRef } from "react";
import { useRouter } from "@webiny/app";
import { useDialogs } from "@webiny/app-admin";

const UNNAMED = "this workflow";

export const useLeaveGuard = (dirty: boolean, name: string): void => {
    const router = useRouter();
    const dialogs = useDialogs();

    const routerRef = useRef(router);
    routerRef.current = router;
    const dialogsRef = useRef(dialogs);
    dialogsRef.current = dialogs;
    const dirtyRef = useRef(dirty);
    dirtyRef.current = dirty;
    const nameRef = useRef(name);
    nameRef.current = name;

    useEffect(() => {
        if (!dirty) {
            return;
        }

        return routerRef.current.addTransitionGuard({
            guard: () => dirtyRef.current,
            onBlocked: () => {
                let accepted = false;
                let label = nameRef.current;
                if (label === "") {
                    label = UNNAMED;
                }

                dialogsRef.current.showDialog({
                    title: "Discard unsaved changes?",
                    content: `You have unsaved changes to “${label}”. If you leave this workflow now, they are lost.`,
                    acceptLabel: "Discard changes",
                    cancelLabel: "Keep editing",
                    onAccept: () => {
                        accepted = true;
                        routerRef.current.confirmTransition();
                    },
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

        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", onBeforeUnload);
        return () => {
            window.removeEventListener("beforeunload", onBeforeUnload);
        };
    }, [dirty]);
};
