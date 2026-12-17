import React from "react";
import { Skeleton } from "@webiny/admin-ui";

const ROWS = [0, 1, 2, 3, 4];

export interface SettingsLoadingProps {
    testId: string;
    rowTestId: string;
}

export const SettingsLoading = ({ testId, rowTestId }: SettingsLoadingProps) => {
    return (
        <div data-testid={testId} className="flex flex-col gap-md">
            {ROWS.map(row => (
                <div key={row} data-testid={rowTestId}>
                    <Skeleton type="text" />
                </div>
            ))}
        </div>
    );
};
