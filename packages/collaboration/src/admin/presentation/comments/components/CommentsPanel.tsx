import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { ReactComponent as CloseIcon } from "@webiny/icons/close.svg";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import type { CommentsPresenter } from "../abstractions.js";
import { ThreadList } from "./ThreadList.js";
import { CollapsibleSection } from "./CollapsibleSection.js";
import { Composer } from "./Composer.js";
import type { CollabThread } from "~/admin/types.js";

interface Props {
    presenter: CommentsPresenter.Interface;
    onJumpToField: (locator: string) => void;
    resolveLabel: (locator: string) => string;
}

export const CommentsPanel = createReactiveComponent((props: Props) => {
    const { presenter, onJumpToField, resolveLabel } = props;
    const { vm } = presenter;

    const filter = vm.filterLocator;
    const matchesFilter = (thread: CollabThread) => !filter || thread.locator === filter;
    const openThreads = vm.threads.filter(matchesFilter);
    const outdatedThreads = vm.outdatedThreads.filter(matchesFilter);
    const resolvedThreads = vm.resolvedThreads.filter(matchesFilter);
    const total = openThreads.length + outdatedThreads.length + resolvedThreads.length;

    return (
        <aside className="flex h-full flex-col border-l-sm border-neutral-dimmed bg-neutral-base font-sans text-neutral-primary">
            <div className="flex shrink-0 items-center justify-between border-b-sm border-neutral-dimmed px-md py-sm-extra">
                <div className="flex items-center gap-sm">
                    <span className="text-md font-semibold">Comments</span>
                    <span className="inline-flex h-md-plus min-w-md-plus items-center justify-center rounded-full bg-neutral-light px-xs-plus text-sm font-semibold text-neutral-strong">
                        {total}
                    </span>
                </div>
                <div className="flex items-center gap-xxs">
                    <IconButton
                        variant="ghost"
                        size="sm"
                        title="Refresh comments"
                        aria-label="Refresh comments"
                        disabled={vm.loading}
                        onClick={() => void presenter.reload()}
                        icon={<RefreshIcon className={cn(vm.loading && "animate-spin")} />}
                    />
                    <IconButton
                        variant="ghost"
                        size="sm"
                        title="Close"
                        aria-label="Close"
                        onClick={() => presenter.closePanel()}
                        icon={<CloseIcon />}
                    />
                </div>
            </div>

            {filter ? (
                <div className="flex shrink-0 items-center gap-sm border-b-sm border-accent-dimmed bg-primary-subtle px-md py-sm-plus text-sm">
                    <span className="min-w-0 flex-1 truncate text-neutral-strong">
                        Showing comments on{" "}
                        <strong className="font-semibold">{resolveLabel(filter)}</strong>
                    </span>
                    <Button
                        variant="ghost"
                        size="sm"
                        text="Show all"
                        onClick={() => presenter.clearFieldFilter()}
                    />
                </div>
            ) : (
                <div className="flex shrink-0 items-center gap-sm border-b-sm border-neutral-dimmed bg-neutral-subtle px-md py-sm-plus text-sm">
                    <span className="inline-flex items-center gap-xs-plus font-semibold text-neutral-strong">
                        <span className="inline-block size-sm rounded-full bg-primary" />
                        {vm.unresolvedCount} unresolved
                    </span>
                    <span className="text-neutral-dimmed">·</span>
                    <span className="text-neutral-muted">across {vm.fieldCount} fields</span>
                </div>
            )}

            <div className="flex flex-1 flex-col gap-md overflow-y-auto p-md">
                {vm.error ? (
                    <div className="rounded-md bg-destructive-subtle px-sm-plus py-sm text-sm text-destructive-primary">
                        {vm.error}
                    </div>
                ) : null}

                <Composer
                    presenter={presenter}
                    activeLocator={vm.activeLocator}
                    resolveLabel={resolveLabel}
                />

                <ThreadList
                    threads={openThreads}
                    presenter={presenter}
                    onJumpToField={onJumpToField}
                />

                {total === 0 && !vm.loading ? (
                    <EmptyState
                        size="sm"
                        illustration={false}
                        description={
                            filter
                                ? "No comments on this field yet. Add the first one above."
                                : "No comments yet. Add the first one above."
                        }
                    />
                ) : null}

                <CollapsibleSection
                    label="Outdated"
                    threads={outdatedThreads}
                    presenter={presenter}
                    onJumpToField={onJumpToField}
                />
                <CollapsibleSection
                    label="Resolved"
                    threads={resolvedThreads}
                    presenter={presenter}
                    onJumpToField={onJumpToField}
                    defaultOpen={false}
                />
            </div>
        </aside>
    );
});
