import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { SegmentedControlPrimitive } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { ReactComponent as RefreshIcon } from "@webiny/icons/refresh.svg";
import type { CommentsPresenter } from "../abstractions.js";
import type { CommentsView } from "../abstractions.js";
import { ThreadList } from "./ThreadList.js";
import { CollapsibleSection } from "./CollapsibleSection.js";
import { Composer } from "./Composer.js";
import type { CollabThread } from "~/admin/types.js";

interface Props {
    presenter: CommentsPresenter.Interface;
    onJumpToField: (locator: string) => void;
    resolveLabel: (locator: string) => string;
}

/** The number of comments the panel lists, and a button that loads them again. For its header. */
export const CommentsPanelActions = createReactiveComponent(
    ({ presenter }: { presenter: CommentsPresenter.Interface }) => {
        const { vm } = presenter;
        const filter = vm.filterLocator;
        const matchesFilter = (thread: CollabThread) => !filter || thread.locator === filter;
        const total =
            vm.threads.filter(matchesFilter).length +
            vm.outdatedThreads.filter(matchesFilter).length +
            vm.resolvedThreads.filter(matchesFilter).length;

        return (
            <>
                <Tag variant="neutral-light" content={total} />
                <IconButton
                    variant="ghost"
                    size="xs"
                    title="Refresh comments"
                    aria-label="Refresh comments"
                    disabled={vm.loading}
                    onClick={() => void presenter.reload()}
                    icon={<RefreshIcon className={cn(vm.loading && "animate-spin")} />}
                />
            </>
        );
    }
);

/** The comments of an entry: the open threads, a composer, and the resolved threads. */
export const CommentsPanel = createReactiveComponent((props: Props) => {
    const { presenter, onJumpToField, resolveLabel } = props;
    const { vm } = presenter;

    const filter = vm.filterLocator;
    const matchesFilter = (thread: CollabThread) => !filter || thread.locator === filter;
    const openThreads = vm.threads.filter(matchesFilter);
    const outdatedThreads = vm.outdatedThreads.filter(matchesFilter);
    const resolvedThreads = vm.resolvedThreads.filter(matchesFilter);
    const openCount = openThreads.length + outdatedThreads.length;
    const views = [
        { value: "open", label: `Open · ${openCount}` },
        { value: "resolved", label: `Resolved · ${resolvedThreads.length}` }
    ];

    return (
        <aside className="flex h-full flex-col bg-neutral-base font-sans text-neutral-primary">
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
            ) : null}

            <div className="flex shrink-0 items-center gap-sm border-b-sm border-neutral-dimmed px-md py-sm">
                <SegmentedControlPrimitive
                    items={views}
                    value={vm.view}
                    onChange={value => presenter.setView(value as CommentsView)}
                />
                {!filter && vm.view === "open" && vm.fieldSummary && (
                    <span className="ml-auto text-sm text-neutral-muted">{vm.fieldSummary}</span>
                )}
            </div>

            <div className="flex flex-1 flex-col gap-md overflow-y-auto p-md">
                {vm.error ? (
                    <Alert type="danger" variant="subtle">
                        {vm.error}
                    </Alert>
                ) : null}

                {vm.view === "open" && (
                    <>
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
                        {openCount === 0 && !vm.loading && (
                            <EmptyState
                                size="sm"
                                illustration={false}
                                description={
                                    filter
                                        ? "No open comments on this field. Add the first one above."
                                        : "No open comments. Add the first one above."
                                }
                            />
                        )}
                        <CollapsibleSection
                            label="Outdated"
                            threads={outdatedThreads}
                            presenter={presenter}
                            onJumpToField={onJumpToField}
                        />
                    </>
                )}

                {vm.view === "resolved" && (
                    <>
                        <ThreadList
                            threads={resolvedThreads}
                            presenter={presenter}
                            onJumpToField={onJumpToField}
                        />
                        {resolvedThreads.length === 0 && !vm.loading && (
                            <EmptyState
                                size="sm"
                                illustration={false}
                                description={
                                    filter
                                        ? "No resolved comments on this field."
                                        : "No resolved comments."
                                }
                            />
                        )}
                    </>
                )}
            </div>
        </aside>
    );
});
