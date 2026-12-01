import React from "react";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";

export interface SettingsLoadErrorProps {
    testId: string;
    title: string;
    text: string;
    tryAgain: string;
    onRetry(): void;
}

// The list did not load; a server error shows the same.
export const SettingsLoadError = ({
    testId,
    title,
    text,
    tryAgain,
    onRetry
}: SettingsLoadErrorProps) => {
    return (
        <div data-testid={testId} className="flex flex-col items-center pt-xl">
            <EmptyState
                type="listing"
                title={title}
                description={text}
                actions={
                    <Button
                        variant="tertiary"
                        text={tryAgain}
                        icon={<RefreshIcon />}
                        onClick={() => onRetry()}
                    />
                }
            />
        </div>
    );
};
