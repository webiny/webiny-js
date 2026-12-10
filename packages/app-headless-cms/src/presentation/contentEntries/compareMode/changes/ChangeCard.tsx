import React from "react";
import { useEffect, useRef } from "react";
import { cn } from "@webiny/admin-ui";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { ChangeKindTag } from "./ChangeKindTag.js";
import { ChangeValue } from "./ChangeValue.js";

interface ChangeCardProps {
    change: IEntryChange;
    active: boolean;
    onSelect: () => void;
    /** Buttons on the right of the title, like Restore. */
    actions?: React.ReactNode;
}

/** The names above a change's label: the trail, and for a list item its place in the list. */
const prefix = (change: IEntryChange): string[] => {
    const parts = [...change.trail];
    const item = change.item;
    if (!item) {
        return parts;
    }
    if (change.kind === "removed" && item.baselineIndex !== null) {
        parts.push(`Was item ${item.baselineIndex + 1}`);
    } else if (item.currentIndex !== null) {
        parts.push(`Item ${item.currentIndex + 1}`);
    }
    return parts;
};

/** One change in the changes panel. A click moves the form to it. */
export const ChangeCard = ({ change, active, onSelect, actions }: ChangeCardProps) => {
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!active) {
            return;
        }
        const card = ref.current;
        if (!card) {
            return;
        }
        card.scrollIntoView({ block: "nearest" });
        card.focus({ preventScroll: true });
        /*
         * Going to a change opens its field in the form, and the form focuses the field once it
         * is rendered. That focus comes back to the card, so J and K keep moving between changes
         * instead of typing. The field keeps its outline.
         */
        const onFocusIn = (event: FocusEvent) => {
            const target = event.target as HTMLElement | null;
            if (!target || card.closest("[data-changes-panel]")?.contains(target)) {
                return;
            }
            document.removeEventListener("focusin", onFocusIn);
            target.blur();
            card.focus({ preventScroll: true });
        };
        document.addEventListener("focusin", onFocusIn);
        const timer = setTimeout(() => document.removeEventListener("focusin", onFocusIn), 1000);
        return () => {
            clearTimeout(timer);
            document.removeEventListener("focusin", onFocusIn);
        };
    }, [active]);

    return (
        <div
            ref={ref}
            role={"button"}
            tabIndex={0}
            aria-current={active || undefined}
            data-testid={"cms.changes-panel.change"}
            data-change-kind={change.kind}
            onClick={onSelect}
            onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelect();
                }
            }}
            className={cn(
                "flex cursor-pointer flex-col gap-xs rounded-lg border-sm bg-neutral-base p-md text-sm outline-none",
                active
                    ? "border-neutral-xstrong"
                    : "border-neutral-dimmed hover:border-neutral-muted",
                "focus-visible:border-neutral-xstrong"
            )}
        >
            <div className={"flex items-start gap-sm"}>
                <div className={"min-w-0 flex-1"}>
                    {prefix(change).map((part, index) => (
                        <span key={index} className={"text-neutral-strong"}>
                            {part}
                            {" / "}
                        </span>
                    ))}
                    <span className={"font-semibold text-neutral-primary"}>{change.label}</span>
                </div>
                <ChangeKindTag kind={change.kind} />
                {actions}
            </div>
            <div className={"min-w-0 break-words text-neutral-primary"}>
                <ChangeValue change={change} />
            </div>
        </div>
    );
};
