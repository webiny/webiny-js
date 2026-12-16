import React from "react";
import { Alert } from "@webiny/admin-ui";

export interface MenuListLoadErrorProps {
    onRetry: () => void;
}

/** The menus could not be loaded: a danger alert with "Try again", no rows. */
export const MenuListLoadError = ({ onRetry }: MenuListLoadErrorProps) => {
    return (
        <Alert
            type={"danger"}
            variant={"subtle"}
            actions={<Alert.Action text={"Try again"} onClick={onRetry} />}
        >
            {"Couldn't load the menus."}
        </Alert>
    );
};
