import React, { useState } from "react";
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
    const ToggleIcon = open ? ExpandMoreIcon : ExpandLessIcon;
    return (
        <div className="flex flex-col gap-sm-extra">
            <button
                className="flex cursor-pointer items-center gap-xs-plus border-0 bg-transparent p-0 text-neutral-strong select-none"
                onClick={() => setOpen(current => !current)}
            >
                <ToggleIcon className="size-md-plus fill-current" />
                <span className="text-sm font-semibold tracking-wide uppercase">
                    {label} · {threads.length}
                </span>
            </button>
            {open ? (
                <ThreadList threads={threads} presenter={presenter} onJumpToField={onJumpToField} />
            ) : null}
        </div>
    );
};
