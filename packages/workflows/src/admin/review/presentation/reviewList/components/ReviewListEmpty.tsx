import React from "react";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import type { ButtonProps } from "@webiny/admin-ui";

export interface ReviewListEmptyProps {
    title: string;
    description: string;
    actionLabel: string | null;
    actionIcon?: React.ReactElement;
    actionVariant?: ButtonProps["variant"];
    onAction: () => void;
}

export const ReviewListEmpty = ({
    title,
    description,
    actionLabel,
    actionIcon,
    actionVariant = "tertiary",
    onAction
}: ReviewListEmptyProps) => {
    let actions: React.ReactNode = null;
    if (actionLabel) {
        actions = (
            <Button
                variant={actionVariant}
                text={actionLabel}
                icon={actionIcon}
                onClick={onAction}
            />
        );
    }

    let descriptionText: string | undefined;
    if (description) {
        descriptionText = description;
    }

    return (
        <EmptyState type="table" title={title} description={descriptionText} actions={actions} />
    );
};
