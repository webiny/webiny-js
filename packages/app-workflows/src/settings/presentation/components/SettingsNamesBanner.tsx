import React from "react";
import { Alert } from "@webiny/admin-ui";

export interface SettingsNamesBannerProps {
    testId: string;
    text: string;
    tryAgain: string;
    onRetry(): void;
}

// The user name lookup failed; the rows show the ids until Try again resolves them.
export const SettingsNamesBanner = ({
    testId,
    text,
    tryAgain,
    onRetry
}: SettingsNamesBannerProps) => {
    return (
        <Alert
            type="danger"
            variant="subtle"
            data-testid={testId}
            actions={<Alert.Action text={tryAgain} onClick={() => onRetry()} />}
        >
            <div>{text}</div>
        </Alert>
    );
};
