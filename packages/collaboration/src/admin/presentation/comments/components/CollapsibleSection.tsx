import React, { useState } from "react";
import { Button } from "@webiny/admin-ui";
import { ReactComponent as ExpandMoreIcon } from "@webiny/icons/expand_more.svg";
import { ReactComponent as ExpandLessIcon } from "@webiny/icons/expand_less.svg";
import type { CommentsPresenter } from "../abstractions.js";
import { ThreadList } from "./ThreadList.js";
import type { CollabThread } from "~/admin/types.js";

interface CollapsibleSectionProps {
    label: string;
    threads: CollabThread[];
    presenter: CommentsPresenter.Interface;
    onJumpToField: (locator: string) => void;
    defaultOpen?: boolean;
}

export const CollapsibleSection = ({
    label,
    threads,
    presenter,
    onJumpToField,
    defaultOpen = true
}: CollapsibleSectionProps) => {
    const [open, setOpen] = useState(defaultOpen);
    if (threads.length === 0) {
        return null;
    }
    const ToggleIcon = open ? ExpandLessIcon : ExpandMoreIcon;
    return (
        <div className="flex flex-col gap-sm-extra">
            <Button
                className="self-start"
                variant="ghost"
                size="sm"
                icon={<ToggleIcon />}
                text={`${label} · ${threads.length}`}
                aria-expanded={open}
                onClick={() => setOpen(current => !current)}
            />
            {open ? (
                <ThreadList threads={threads} presenter={presenter} onJumpToField={onJumpToField} />
            ) : null}
        </div>
    );
};
