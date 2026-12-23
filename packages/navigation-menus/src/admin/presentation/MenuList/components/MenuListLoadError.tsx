import React from "react";
import { Alert } from "@webiny/admin-ui";

export interface MenuListLoadErrorProps {
    onRetry: () => void;
}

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
