import React from "react";
import { Alert } from "@webiny/admin-ui";
import { useRouter } from "@webiny/app/router.js";
import { Routes } from "~/admin/routes.js";

const OPEN_SETTINGS = "Open settings";

interface CodeChangedLineProps {
    text: string;
}

/** The one-line "Code changed" warning above the menu list, with a way to the settings. */
export const CodeChangedLine = ({ text }: CodeChangedLineProps) => {
    const { goToRoute } = useRouter();
    return (
        <Alert
            type={"warning"}
            variant={"subtle"}
            size={"sm"}
            actions={
                <Alert.Action text={OPEN_SETTINGS} onClick={() => goToRoute(Routes.Settings)} />
            }
        >
            {text}
        </Alert>
    );
};
