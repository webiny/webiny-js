import React, { useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "@webiny/admin-ui";
import { TextareaPrimitive } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { avatarColor } from "./avatar.js";
import { initials } from "./avatar.js";
import type { CollabUser } from "~/admin/types.js";

interface Props {
    value: string;
    onChange: (value: string) => void;
    onMention?: (userId: string) => void;
    users: CollabUser[];
    /** User id to omit from suggestions (e.g. the current user). */
    excludeUserId?: string;
    placeholder?: string;
    className?: string;
    autoFocus?: boolean;
    maxHeight?: number;
    /** Lines the box shows while empty. Default 1. */
    minRows?: number;
    onKeyDown?: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}

// The active @token immediately before the caret (start of line or after whitespace).
const MENTION_RE = /(?:^|\s)@([\w.\-]*)$/;

/**
 * An auto-growing textarea with @mention autocomplete. Detects an `@query` before the caret,
 * shows a filtered user list, and on select inserts `@Display Name ` and reports the user id
 * (mentions are tracked by the parent — best-effort, not re-parsed from text).
 */
export const MentionTextarea = ({
    value,
    onChange,
    onMention,
    users,
    excludeUserId,
    placeholder,
    className,
    autoFocus,
    maxHeight = 220,
    minRows = 1,
    onKeyDown
}: Props) => {
    const ref = useRef<HTMLTextAreaElement>(null);
    // When the user dismisses the menu with Esc, keep it closed until they type again
    // (otherwise the following keyup/click re-detects the same @token and reopens it).
    const dismissedRef = useRef(false);
    const [query, setQuery] = useState<string | null>(null);
    const [atIndex, setAtIndex] = useState(0);
    const [caret, setCaret] = useState(0);
    const [highlight, setHighlight] = useState(0);
    const [pendingCaret, setPendingCaret] = useState<number | null>(null);

    const resize = () => {
        const el = ref.current;
        if (!el) {
            return;
        }
        el.style.height = "auto";
        // A box inside a closed panel has no layout yet and measures 0. Keep the height its rows
        // give it instead of pinning it to 0px.
        if (el.scrollHeight === 0) {
            return;
        }
        const next = Math.min(el.scrollHeight, maxHeight);
        el.style.height = `${next}px`;
        el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
    };

    useLayoutEffect(() => {
        resize();
    }, [value]);

    useLayoutEffect(() => {
        if (pendingCaret !== null && ref.current) {
            ref.current.selectionStart = pendingCaret;
            ref.current.selectionEnd = pendingCaret;
            ref.current.focus();
            setPendingCaret(null);
        }
    });

    const matches =
        query !== null
            ? users
                  .filter(user => {
                      if (excludeUserId && user.id === excludeUserId) {
                          return false;
                      }
                      const q = query.toLowerCase();
                      return (
                          user.displayName.toLowerCase().includes(q) ||
                          (user.email || "").toLowerCase().includes(q)
                      );
                  })
                  .slice(0, 6)
            : [];

    const detect = (text: string, position: number) => {
        if (dismissedRef.current) {
            setQuery(null);
            return;
        }
        const match = text.slice(0, position).match(MENTION_RE);
        if (match) {
            setQuery(match[1]);
            setAtIndex(position - match[1].length - 1);
            setHighlight(0);
        } else {
            setQuery(null);
        }
    };

    const accept = (user: CollabUser) => {
        const insert = `@${user.displayName} `;
        const next = value.slice(0, atIndex) + insert + value.slice(caret);
        onChange(next);
        onMention?.(user.id);
        setQuery(null);
        setPendingCaret(atIndex + insert.length);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // Always isolate keys from the CMS editor's global shortcuts.
        event.stopPropagation();

        if (query !== null && matches.length > 0) {
            if (event.key === "ArrowDown") {
                event.preventDefault();
                setHighlight(h => (h + 1) % matches.length);
                return;
            }
            if (event.key === "ArrowUp") {
                event.preventDefault();
                setHighlight(h => (h - 1 + matches.length) % matches.length);
                return;
            }
            if (event.key === "Enter" || event.key === "Tab") {
                event.preventDefault();
                accept(matches[highlight]);
                return;
            }
            if (event.key === "Escape") {
                event.preventDefault();
                dismissedRef.current = true;
                setQuery(null);
                return;
            }
        }

        onKeyDown?.(event);
    };

    return (
        <div className="relative min-w-0 flex-1">
            <TextareaPrimitive
                textareaRef={ref}
                size="md"
                // `forwardEventOnChange` makes the primitive pass the native event (not just the
                // value) so we can keep reading `event.target.selectionStart` for caret detection.
                forwardEventOnChange
                className={cn("min-h-0 resize-none", className)}
                value={value}
                placeholder={placeholder}
                autoFocus={autoFocus}
                rows={minRows}
                onChange={event => {
                    // Typing re-enables suggestions after an Esc dismissal.
                    dismissedRef.current = false;
                    onChange(event.target.value);
                    const position = event.target.selectionStart ?? event.target.value.length;
                    setCaret(position);
                    detect(event.target.value, position);
                }}
                onClick={event => {
                    const el = event.currentTarget;
                    const position = el.selectionStart ?? 0;
                    setCaret(position);
                    detect(el.value, position);
                }}
                onKeyUp={event => {
                    const el = event.currentTarget;
                    const position = el.selectionStart ?? 0;
                    setCaret(position);
                    detect(el.value, position);
                }}
                onKeyDown={handleKeyDown}
                onBlur={() => window.setTimeout(() => setQuery(null), 120)}
            />
            {query !== null && matches.length > 0 ? (
                <div className="absolute top-full left-0 z-20 mt-xs max-h-[220px] w-full overflow-y-auto rounded-lg border-sm border-neutral-dimmed bg-neutral-base p-xs shadow-lg">
                    {matches.map((user, index) => (
                        <button
                            key={user.id}
                            className={cn(
                                "flex w-full cursor-pointer items-center gap-sm rounded-md border-0 bg-transparent px-sm py-xs-plus text-left hover:bg-neutral-light",
                                index === highlight && "bg-neutral-light"
                            )}
                            onMouseDown={event => {
                                event.preventDefault();
                                accept(user);
                            }}
                        >
                            <Avatar
                                size="sm"
                                fallback={
                                    <Avatar.Fallback
                                        className="text-neutral-light"
                                        style={{ backgroundColor: avatarColor(user.displayName) }}
                                    >
                                        {initials(user.displayName)}
                                    </Avatar.Fallback>
                                }
                            />
                            <span className="flex min-w-0 flex-col">
                                <span className="truncate text-sm font-semibold text-neutral-primary">
                                    {user.displayName}
                                </span>
                                {user.email ? (
                                    <span className="truncate text-sm text-neutral-muted">
                                        {user.email}
                                    </span>
                                ) : null}
                            </span>
                        </button>
                    ))}
                </div>
            ) : null}
        </div>
    );
};
