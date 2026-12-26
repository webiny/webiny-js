import React from "react";
import { Alert } from "@webiny/admin-ui";
import { Heading } from "@webiny/admin-ui";

export interface EditorBannerProps {
    title: string | null;
    message: string;
    actionLabel: string | null;
    dismissible: boolean;
    testId: string;
    onAction?(): void;
    onDismiss?(): void;
}

export const EditorBanner = (props: EditorBannerProps) => {
    const { title, message, actionLabel, dismissible, testId, onAction, onDismiss } = props;

    let titleLine: React.ReactNode = null;
    if (title !== null) {
        titleLine = <Heading level={6}>{title}</Heading>;
    }

    let actions: React.ReactElement | undefined = undefined;
    if (actionLabel !== null) {
        actions = <Alert.Action text={actionLabel} onClick={onAction} />;
    }

    return (
        <div className="px-lg pt-md">
            <Alert
                type="danger"
                variant="subtle"
                data-testid={testId}
                showCloseButton={dismissible}
                onClose={onDismiss}
                actions={actions}
            >
                {titleLine}
                <div>{message}</div>
            </Alert>
        </div>
    );
};
