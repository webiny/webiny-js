import React from "react";
import { createReactiveComponent, useSecurity } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import type { CommentsPresenter } from "../abstractions.js";
import { MentionTextarea } from "./MentionTextarea.js";

interface Props {
    presenter: CommentsPresenter.Interface;
    activeLocator: string | null;
    resolveLabel: (locator: string) => string;
}

export const Composer = createReactiveComponent((props: Props) => {
    const { presenter, activeLocator, resolveLabel } = props;
    const { identity } = useSecurity();
    const { body, submitting } = presenter.vm.composer;

    return (
        <div className="flex flex-col gap-sm">
            {activeLocator ? (
                <Tag
                    className="self-start"
                    variant="accent-light"
                    content={resolveLabel(activeLocator)}
                    onDismiss={() => presenter.setActiveLocator(null)}
                    dismissIconLabel="Comment on the whole entry instead"
                />
            ) : (
                <Tag className="self-start" variant="neutral-light" content="Whole entry" />
            )}

            <MentionTextarea
                value={body}
                placeholder="Add a comment…"
                autoFocus={!!activeLocator}
                minRows={2}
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
    );
});
