import React from "react";
import { cn } from "@webiny/admin-ui";
import { DropdownMenu } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { ReactComponent as CloseIcon } from "@webiny/icons/close.svg";
import { ReactComponent as ChevronDownIcon } from "@webiny/icons/keyboard_arrow_down.svg";
import type { ActivityPanelPresenter } from "../abstractions.js";
import { FilterChoiceIcon } from "./FilterChoiceIcon.js";
import { FilterChoiceLabel } from "./FilterChoiceLabel.js";

interface FilterDropdownProps {
    menu: ActivityPanelPresenter.FilterMenu;
    /** `null` sets the filter back to All. */
    onSelect(value: string | null): void;
}

/**
 * One filter: a bordered control naming the current value, and a menu of what else this entry's
 * history offers.
 *
 * The clear cross is a sibling of the trigger, not inside it. Drawn as one box, it is two actions,
 * open the menu and clear the filter, and a button inside a button is neither valid markup nor
 * reachable by keyboard. The chevron is decoration and sits outside the trigger too.
 */
export const FilterDropdown = ({ menu, onSelect }: FilterDropdownProps) => {
    let clear: React.ReactNode = null;

    if (menu.set) {
        clear = (
            <IconButton
                size={"xxs"}
                variant={"ghost"}
                aria-label={menu.clearLabel}
                icon={<CloseIcon />}
                onClick={() => onSelect(null)}
            />
        );
    }

    return (
        <div
            className={cn(
                "flex h-xl min-w-0 flex-1 items-center gap-xxs rounded-md border-sm bg-neutral-base px-xs",
                "hover:border-neutral-strong",
                // `DropdownMenu` wraps its trigger in an inline-block of its own, which has to be
                // told to fill the box.
                "[&>div]:min-w-0 [&>div]:flex-1",
                menu.set ? "border-primary-muted" : "border-neutral-muted"
            )}
        >
            <DropdownMenu
                trigger={
                    <button
                        type={"button"}
                        className={cn(
                            "flex w-full min-w-0 cursor-pointer items-center text-left text-md",
                            menu.set ? "text-neutral-primary" : "text-neutral-strong"
                        )}
                    >
                        <span className={"min-w-0 flex-1 truncate"}>{menu.label}</span>
                    </button>
                }
            >
                <DropdownMenu.Item text={menu.allLabel} onClick={() => onSelect(null)} />
                {menu.choices.map(choice => (
                    <DropdownMenu.Item
                        key={choice.value}
                        icon={
                            choice.actorKind ? (
                                <FilterChoiceIcon kind={choice.actorKind} />
                            ) : undefined
                        }
                        onClick={() => onSelect(choice.value)}
                        className={cn(choice.selected && "bg-primary-subtle")}
                        text={<FilterChoiceLabel choice={choice} />}
                    />
                ))}
                {/*
                  What the list is drawn from, said once at its foot. The choices are the entry's
                  own activity, so a reader expecting a revision that isn't there learns the list
                  is history, not a catalogue of every revision.
                */}
                <DropdownMenu.Label
                    className={
                        "mt-xxs border-t-sm border-neutral-dimmed bg-neutral-light px-sm-plus py-xs-plus text-sm font-normal normal-case text-neutral-strong"
                    }
                    text={menu.note}
                />
            </DropdownMenu>
            {clear}
            <Icon size={"sm"} label={""} icon={<ChevronDownIcon />} className={"shrink-0"} />
        </div>
    );
};
