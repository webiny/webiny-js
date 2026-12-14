import React from "react";
import { EmptyState } from "@webiny/admin-ui";

export interface SettingsNoAccessProps {
    testId: string;
    title: string;
    text: string;
}

// Without the editor permission, or after a NotAuthorized answer.
export const SettingsNoAccess = ({ testId, title, text }: SettingsNoAccessProps) => {
    return (
        <div data-testid={testId} className="flex flex-col items-center pt-xl">
            <EmptyState type="content" title={title} description={text} />
        </div>
    );
};
