import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useSecurity } from "@webiny/app-admin";
import { Avatar } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import type { CommentsPresenter } from "../abstractions.js";
import { avatarColor } from "./avatar.js";
import { initials } from "./avatar.js";
import { MentionTextarea } from "./MentionTextarea.js";

interface Props {
    presenter: CommentsPresenter.Interface;
    activeLocator: string | null;
    resolveLabel: (locator: string) => string;
}

export const Composer = createReactiveComponent((props: Props) => {
    const { presenter, activeLocator, resolveLabel } = props;
    const { identity } = useSecurity();
    const authorName = identity?.displayName || "You";
    const { body, submitting } = presenter.vm.composer;

    return (
        <div className="flex flex-col gap-sm-plus">
            {activeLocator ? (
                <Tag
                    className="self-start"
                    content={resolveLabel(activeLocator)}
                    swatchColor="var(--color-primary)"
                    onDismiss={() => presenter.setActiveLocator(null)}
                    dismissIconLabel="Comment on the whole entry instead"
                />
            ) : (
                <Tag className="self-start" content="Whole entry" />
            )}

            <div className="flex flex-col gap-sm-plus rounded-lg border-md border-neutral-dimmed-darker p-sm-extra transition focus-within:border-accent-default focus-within:ring-lg focus-within:ring-primary-dimmed hover:border-accent-default hover:ring-lg hover:ring-primary-dimmed">
                <div className="flex gap-sm-plus">
                    <Avatar
                        size="sm"
                        fallback={
                            <Avatar.Fallback
                                className="text-neutral-light"
                                style={{ backgroundColor: avatarColor(authorName) }}
                            >
                                {initials(authorName)}
                            </Avatar.Fallback>
                        }
                    />
                    <MentionTextarea
                        className="min-h-[44px] rounded-none border-0 bg-transparent px-0 py-xs text-md text-neutral-primary hover:bg-transparent focus:bg-transparent resize-none"
                        value={body}
                        placeholder="Add a comment…"
                        autoFocus={!!activeLocator}
                        maxHeight={240}
                        users={presenter.vm.mentionableUsers}
                        excludeUserId={identity?.id}
                        onChange={value => presenter.setComposerBody(value)}
                        onMention={userId => presenter.addComposerMention(userId)}
                        onKeyDown={event => {
                            event.stopPropagation();
                            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                                void presenter.submitComposer();
                            }
                        }}
                    />
                </div>
                <div className="flex items-center justify-end gap-sm">
                    <Button
                        variant="ghost"
                        size="sm"
                        text="Cancel"
                        onClick={() => presenter.resetComposer()}
                        disabled={submitting || !body}
                    />
                    <Button
                        variant="primary"
                        size="sm"
                        text="Comment"
                        onClick={() => void presenter.submitComposer()}
                        disabled={submitting || !body.trim()}
                    />
                </div>
            </div>
        </div>
    );
});
