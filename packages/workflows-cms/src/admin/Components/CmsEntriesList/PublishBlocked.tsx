import React from "react";
import { useId } from "react";
import { Tooltip } from "@webiny/admin-ui";
import { OptionsMenuItem } from "@webiny/app-admin";
import { ReactComponent as PublishIcon } from "@webiny/icons/visibility.svg";

export interface PublishBlockedProps {
    reason: string;
}

export const PublishBlocked = ({ reason }: PublishBlockedProps) => {
    const descriptionId = useId();

    return (
        <span aria-describedby={descriptionId}>
            <Tooltip
                content={reason}
                trigger={
                    <OptionsMenuItem
                        icon={<PublishIcon />}
                        label={"Publish"}
                        disabled={true}
                        onAction={() => {}}
                        data-testid={"aco.actions.entry.publish.blocked"}
                    />
                }
            />
            <span id={descriptionId} className={"sr-only"}>
                {reason}
            </span>
        </span>
    );
};
