import React from "react";
import { cn } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as ChevronDownIcon } from "@webiny/icons/keyboard_arrow_down.svg";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { ActivityRow } from "./ActivityRow.js";
import { RevisionStatusTag } from "./RevisionStatusTag.js";

interface RevisionGroupProps {
    presenter: ActivityPanelPresenter.Interface;
    group: ActivityPanelPresenter.RevisionGroup;
}

/**
 * One revision, and the rows under it.
 *
 * The whole band opens and closes the group: it is the full width of the panel and already where
 * the eye lands. It stays stuck to the top while its rows scroll past, so the revision stays named.
 * It says how many saves and over what span, so a shut revision tells the reader whether it is
 * worth opening.
 *
 * A closed group unmounts its rows: closing a revision is how a reader gets rid of it, and a long
 * history would otherwise keep every row alive.
 */
export const RevisionGroup = ({ presenter, group }: RevisionGroupProps) => {
    const panelId = `activity-revision-${group.revision}`;
    let status: React.ReactNode = null;
    let current: React.ReactNode = null;
    let rows: React.ReactNode = null;

    if (group.status) {
        status = <RevisionStatusTag status={group.status} />;
    }

    if (group.isCurrent) {
        current = <Tag className={"shrink-0"} variant={"accent-light"} content={"Current"} />;
    }

    if (group.open) {
        rows = group.rows.map(row => <ActivityRow key={row.id} row={row} />);
    }

    return (
        <div>
            <button
                type={"button"}
                onClick={() => presenter.toggleRevision(group.revision)}
                aria-expanded={group.open}
                aria-controls={panelId}
                className={
                    "sticky top-0 z-10 flex w-full cursor-pointer items-center gap-sm border-b-sm border-neutral-dimmed bg-neutral-subtle px-md py-sm-plus text-left hover:bg-neutral-light"
                }
            >
                <Icon
                    size={"sm"}
                    label={""}
                    icon={<ChevronDownIcon />}
                    className={cn("shrink-0 transition-transform", group.open && "rotate-180")}
                />
                <Text size={"md"} className={"shrink-0 font-semibold whitespace-nowrap"}>
                    {group.label}
                </Text>
                {status}
                {current}
                {/* The counts are what a reader can lose the tail of, so they are what gives. */}
                <Text size={"sm"} className={"ml-auto min-w-0 truncate text-neutral-muted"}>
                    {group.meta}
                </Text>
            </button>
            <div id={panelId}>{rows}</div>
        </div>
    );
};
