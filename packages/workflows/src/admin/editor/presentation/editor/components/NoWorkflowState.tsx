import React from "react";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";

export interface NoWorkflowStateProps {
    title: string;
    description: string;
    onCreate(): void;
}

export const NoWorkflowState = ({ title, description, onCreate }: NoWorkflowStateProps) => {
    return (
        <EmptyState
            type="layout"
            title={title}
            description={description}
            actions={
                <Button
                    variant="primary"
                    text="Create workflow"
                    icon={<AddIcon />}
                    onClick={onCreate}
                />
            }
        />
    );
};
