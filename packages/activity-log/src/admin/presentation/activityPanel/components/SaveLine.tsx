import React from "react";
import { Text } from "@webiny/admin-ui";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { FieldGroup } from "./FieldGroup.js";

interface SaveLineProps {
    save: ActivityPanelPresenter.Save;
    /** Only a run of several saves times each one. */
    showTime: boolean;
}

/**
 * One save: its clock, then the fields it touched. No sentence of its own: the run above carries
 * it, and a description per save was most of what made five fields take five lines.
 */
export const SaveLine = ({ save, showTime }: SaveLineProps) => {
    let time: React.ReactNode = null;

    if (showTime) {
        time = (
            <Text
                size={"sm"}
                className={"shrink-0 tabular-nums whitespace-nowrap text-neutral-disabled"}
            >
                {save.clock}
            </Text>
        );
    }

    return (
        <div className={"flex items-baseline gap-xs"}>
            {time}
            <div className={"flex min-w-0 flex-1 flex-col gap-xxs"}>
                {save.groups.map(group => (
                    <FieldGroup key={group.key} group={group} />
                ))}
            </div>
        </div>
    );
};
