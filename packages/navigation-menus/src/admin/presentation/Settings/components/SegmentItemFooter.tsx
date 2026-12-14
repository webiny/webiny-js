import React from "react";
import { Button } from "@webiny/admin-ui";

const CANCEL_TEXT = "Cancel";
const DONE_TEXT = "Done";

export interface SegmentItemFooterProps {
    title: string;
    /** The item has values at this scope that "Use defaults" would remove. */
    canUseDefaults: boolean;
    onUseDefaults(): void;
    onCancel(): void;
    onDone(): void;
}

/** The actions of the open segment item: use the defaults, cancel its edits, or finish. */
export const SegmentItemFooter = ({
    title,
    canUseDefaults,
    onUseDefaults,
    onCancel,
    onDone
}: SegmentItemFooterProps) => {
    let useDefaults: React.ReactNode = null;
    if (canUseDefaults) {
        useDefaults = (
            <Button
                variant={"link"}
                size={"sm"}
                text={`Use defaults for ${title}`}
                onClick={onUseDefaults}
            />
        );
    }

    return (
        <div className={"flex items-center gap-sm"}>
            {useDefaults}
            <div className={"flex-1"} />
            <Button variant={"secondary"} size={"sm"} text={CANCEL_TEXT} onClick={onCancel} />
            <Button variant={"tertiary"} size={"sm"} text={DONE_TEXT} onClick={onDone} />
        </div>
    );
};
