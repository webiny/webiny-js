import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { reaction } from "mobx";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { FormView } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as UpIcon } from "@webiny/icons/arrow_upward.svg";
import { ReactComponent as DownIcon } from "@webiny/icons/arrow_downward.svg";
import { ReactComponent as SyncIcon } from "@webiny/icons/swap_vert.svg";
import type { CmsContentEntryRevision } from "~/types.js";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { CompareModeFeature } from "./feature.js";
import { CompareModePanelActions } from "./CompareModePanelActions.js";
import { CompareHighlightProvider } from "./CompareHighlightProvider.js";
import type { CompareModePresenter } from "./abstractions.js";
import { CHANGE_KIND_LABELS } from "./changes/ChangeKindTag.js";
import { ChangeKindTag } from "./changes/ChangeKindTag.js";
import { baselineLabel, revisionLabel } from "./revisionLabel.js";

/** True when a key press is typing into a field, not a shortcut. */
const isTyping = (event: KeyboardEvent): boolean => {
    const target = event.target as HTMLElement | null;
    if (!target) {
        return false;
    }
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
};

/** J and K go to the next and the previous change while compare mode is on. */
const useChangeShortcuts = (presenter: CompareModePresenter.Interface, enabled: boolean) => {
    useEffect(() => {
        if (!enabled) {
            return;
        }
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event)) {
                return;
            }
            if (event.key === "j") {
                event.preventDefault();
                presenter.next();
            } else if (event.key === "k") {
                event.preventDefault();
                presenter.previous();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [presenter, enabled]);
};

/** How long scrolling stays unlinked after going to a change, so each form scrolls to its field. */
const GO_TO_PAUSE = 1000;

/**
 * Going to a change opens its field in the form, and the form focuses the field once it is
 * rendered. That focus goes back to the toolbar, so J and K keep moving between changes instead
 * of typing. The field keeps its outline.
 */
const useKeepFocus = (presenter: CompareModePresenter.Interface) => {
    const toolbarRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let release: (() => void) | null = null;
        const dispose = reaction(
            () => presenter.vm.activeChangeId,
            activeChangeId => {
                release?.();
                const toolbar = toolbarRef.current;
                if (!activeChangeId || !toolbar) {
                    return;
                }
                const onFocusIn = (event: FocusEvent) => {
                    const target = event.target as HTMLElement | null;
                    if (!target || toolbar.contains(target)) {
                        return;
                    }
                    release?.();
                    target.blur();
                    toolbar.focus({ preventScroll: true });
                };
                document.addEventListener("focusin", onFocusIn);
                const timer = setTimeout(() => release?.(), GO_TO_PAUSE);
                release = () => {
                    clearTimeout(timer);
                    document.removeEventListener("focusin", onFocusIn);
                    release = null;
                };
            }
        );
        return () => {
            dispose();
            release?.();
        };
    }, [presenter]);

    return toolbarRef;
};

/**
 * Keeps the two forms at the same scroll position while "Scroll together" is on. The open form's
 * scroll container is found from the scroll events in its pane, since a live preview model puts
 * it inside its own split view.
 */
const useScrollTogether = (presenter: CompareModePresenter.Interface) => {
    const baselineRef = useRef<HTMLDivElement>(null);
    const currentRef = useRef<HTMLDivElement>(null);
    const currentScroller = useRef<HTMLElement | null>(null);
    const pausedUntil = useRef(0);

    useEffect(() => {
        return reaction(
            () => presenter.vm.activeChangeId,
            () => {
                pausedUntil.current = Date.now() + GO_TO_PAUSE;
            }
        );
    }, [presenter]);

    const linked = () => presenter.vm.scrollTogether && Date.now() > pausedUntil.current;

    const copyScroll = (from: HTMLElement, to: HTMLElement | null) => {
        if (to && Math.abs(to.scrollTop - from.scrollTop) > 1) {
            to.scrollTop = from.scrollTop;
        }
    };

    useEffect(() => {
        const pane = currentRef.current;
        if (!pane) {
            return;
        }
        const onScroll = (event: Event) => {
            const target = event.target;
            // Only the container of the whole form counts, not a text area inside it.
            if (!(target instanceof HTMLElement) || !target.querySelector("[data-compare-form]")) {
                return;
            }
            currentScroller.current = target;
            if (linked()) {
                copyScroll(target, baselineRef.current);
            }
        };
        pane.addEventListener("scroll", onScroll, true);
        return () => pane.removeEventListener("scroll", onScroll, true);
    }, []);

    const onBaselineScroll = (event: React.UIEvent<HTMLDivElement>) => {
        if (linked()) {
            copyScroll(event.currentTarget, currentScroller.current);
        }
    };

    return { baselineRef, currentRef, onBaselineScroll };
};

const KIND_SWATCHES: Record<EntryDiffKind, string> = {
    changed: "bg-warning-subtle",
    added: "bg-success-subtle",
    removed: "bg-destructive-subtle",
    moved: "bg-neutral-dimmed"
};

/** "19 edited · 3 added · 3 removed": the kinds that have changes. */
const ChangeCounts = ({ counts }: { counts: Record<EntryDiffKind, number> }) => {
    const kinds = (["changed", "added", "removed", "moved"] as const).filter(kind => {
        return counts[kind] > 0;
    });
    return (
        <div className={"flex shrink-0 items-center gap-md"}>
            {kinds.map(kind => (
                <span key={kind} className={"flex items-center gap-xs whitespace-nowrap"}>
                    <span
                        aria-hidden={true}
                        className={`size-[12px] rounded-xs ${KIND_SWATCHES[kind]}`}
                    />
                    <Text size={"sm"} className={"text-neutral-strong"}>
                        {`${counts[kind]} ${CHANGE_KIND_LABELS[kind].toLowerCase()}`}
                    </Text>
                </span>
            ))}
        </div>
    );
};

const CompareToolbar = createReactiveComponent(() => {
    const { presenter } = useFeature(CompareModeFeature);
    const toolbarRef = useKeepFocus(presenter);
    const { vm } = presenter;
    const total = vm.changes.length;

    let navigation: React.ReactNode = null;
    if (total > 0) {
        const position = vm.activeIndex === -1 ? "–" : String(vm.activeIndex + 1);
        navigation = (
            <div className={"flex shrink-0 items-center gap-xs"}>
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    icon={<UpIcon />}
                    aria-label={"Previous change (K)"}
                    title={"Previous change (K)"}
                    onClick={() => presenter.previous()}
                />
                <Text size={"sm"} className={"whitespace-nowrap text-neutral-strong tabular-nums"}>
                    {`${position} of ${total}`}
                </Text>
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    icon={<DownIcon />}
                    aria-label={"Next change (J)"}
                    title={"Next change (J)"}
                    onClick={() => presenter.next()}
                />
            </div>
        );
    }

    let actions: React.ReactNode = null;
    if (vm.baselineRevisionId && vm.currentRevisionId) {
        actions = (
            <CompareModePanelActions
                baselineRevisionId={vm.baselineRevisionId}
                currentRevisionId={vm.currentRevisionId}
            />
        );
    }

    return (
        <div
            ref={toolbarRef}
            tabIndex={-1}
            className={
                "flex h-[48px] shrink-0 items-center gap-sm border-b-sm border-neutral-dimmed bg-neutral-base px-md outline-none"
            }
            data-testid={"cms.compare.toolbar"}
        >
            <Text size={"sm"} className={"font-semibold text-neutral-primary"}>
                Compare
            </Text>
            <SegmentedControl
                variant={"dimmed"}
                items={[
                    { value: "all", label: "All fields" },
                    { value: "changed", label: `Changed ${total}` }
                ]}
                value={vm.changedOnly ? "changed" : "all"}
                onChange={value => presenter.setChangedOnly(value === "changed")}
            />
            {vm.diff ? <ChangeCounts counts={vm.diff.counts} /> : null}
            <div className={"flex-1"} />
            <Button
                variant={vm.scrollTogether ? "secondary" : "ghost"}
                size={"sm"}
                icon={<SyncIcon />}
                text={"Scroll together"}
                aria-pressed={vm.scrollTogether}
                onClick={() => presenter.setScrollTogether(!vm.scrollTogether)}
                data-testid={"cms.compare.scroll-together"}
            />
            {navigation}
            {actions}
        </div>
    );
});

/** "2 Dec, Kresimir K" */
const savedText = (revision: CmsContentEntryRevision): string => {
    const date = new Date(revision.revisionSavedOn || revision.savedOn).toLocaleDateString(
        undefined,
        { day: "numeric", month: "short" }
    );
    const author = revision.revisionSavedBy?.displayName || revision.revisionCreatedBy?.displayName;
    return author ? `${date}, ${author}` : date;
};

const BaselinePane = createReactiveComponent(
    ({
        scrollRef,
        onScroll
    }: {
        scrollRef: React.RefObject<HTMLDivElement | null>;
        onScroll: (event: React.UIEvent<HTMLDivElement>) => void;
    }) => {
        const { presenter } = useFeature(CompareModeFeature);
        const { vm } = presenter;
        const baseline = vm.baselineOptions.find(revision => revision.id === vm.baselineRevisionId);

        let picker: React.ReactNode = null;
        if (vm.baselineOptions.length > 0) {
            picker = (
                <div className={"w-[200px] shrink-0"}>
                    <Select
                        size={"md"}
                        variant={"secondary"}
                        value={vm.baselineRevisionId ?? undefined}
                        placeholder={"Pick a revision"}
                        displayResetAction={false}
                        onChange={value => presenter.selectBaseline(value)}
                        options={vm.baselineOptions.map(revision => ({
                            value: revision.id,
                            label: revisionLabel(revision)
                        }))}
                        aria-label={"Baseline revision"}
                    />
                </div>
            );
        }

        let content: React.ReactNode;
        if (vm.error) {
            content = <Alert type={"danger"}>{vm.error}</Alert>;
        } else if (!vm.baselineRevisionId) {
            content = (
                <Text size={"sm"} className={"text-neutral-muted"}>
                    This entry has no other revision to compare with.
                </Text>
            );
        } else if (vm.loading || !vm.baselineForm || !vm.diff) {
            content = <Loader size={"md"} />;
        } else {
            content = (
                <>
                    {!vm.diff.hasChanges ? (
                        <Text size={"sm"} className={"mb-md block text-neutral-muted"}>
                            The revisions have the same values.
                        </Text>
                    ) : null}
                    {/* `inert`: the baseline is shown for reading. Its fields take no input. */}
                    <div inert={true} data-testid={"cms.compare.baseline"}>
                        <CompareHighlightProvider
                            diff={vm.diff}
                            side={"baseline"}
                            activePath={vm.activeBaselinePath}
                            changedOnly={vm.changedOnly}
                            baselineLabel={baselineLabel(vm)}
                        >
                            <FormView name={"ContentEntryCompareBaseline"} form={vm.baselineForm} />
                        </CompareHighlightProvider>
                    </div>
                </>
            );
        }

        return (
            <section
                aria-label={"Baseline revision"}
                className={"flex min-w-0 flex-1 flex-col border-r-sm border-neutral-dimmed"}
            >
                <div
                    className={
                        "flex h-[48px] shrink-0 items-center gap-sm border-b-sm border-neutral-dimmed bg-neutral-base px-md"
                    }
                >
                    {picker}
                    {baseline ? (
                        <Text size={"sm"} className={"truncate text-neutral-strong"}>
                            {`${savedText(baseline)} · read-only`}
                        </Text>
                    ) : null}
                </div>
                <div
                    ref={scrollRef}
                    onScroll={onScroll}
                    className={"min-h-0 flex-1 overflow-y-auto bg-neutral-light"}
                >
                    <div className={"flex justify-center px-lg pt-xl pb-xl"}>
                        <div className={"w-full rounded-lg bg-neutral-base p-lg"}>{content}</div>
                    </div>
                </div>
            </section>
        );
    }
);

/** "Form  v2 · Draft  you are editing this" over the open revision. */
const CurrentPaneHeader = createReactiveComponent(() => {
    const formPresenter = useContentEntryFormPresenter();
    const { entry, isDirty } = formPresenter.vm;
    const meta = entry?.meta;
    return (
        <div
            className={
                "flex h-[48px] shrink-0 items-center gap-sm border-b-sm border-neutral-dimmed bg-neutral-base px-md"
            }
        >
            <Text size={"sm"} className={"font-semibold text-neutral-primary"}>
                Form
            </Text>
            {meta ? (
                <Tag
                    variant={"neutral-light"}
                    content={revisionLabel({ meta } as CmsContentEntryRevision)}
                />
            ) : null}
            {isDirty ? <ChangeKindTag kind={"changed"} text={"Unsaved changes"} /> : null}
            <Text size={"sm"} className={"truncate text-neutral-strong"}>
                you are editing this
            </Text>
        </div>
    );
});

interface CompareViewProps {
    /** The open revision's form, in its scroll container. */
    children: React.ReactNode;
    className?: string;
}

/**
 * The editor's form area. While compare mode is on, it puts the baseline revision, read-only, on
 * the left of the form and a toolbar over both. Both forms mark what changed. While it is off,
 * it shows the form alone. The form stays at the same place in the tree either way, so turning
 * compare mode on or off does not render it again from scratch.
 */
export const CompareView = createReactiveComponent(({ children, className }: CompareViewProps) => {
    const { presenter } = useFeature(CompareModeFeature);
    const comparing = presenter.vm.enabled;
    const { baselineRef, currentRef, onBaselineScroll } = useScrollTogether(presenter);
    useChangeShortcuts(presenter, comparing);

    return (
        <div
            className={cn("flex min-w-0 flex-1 flex-col", className)}
            data-compare-view={comparing || undefined}
        >
            {comparing ? <CompareToolbar /> : null}
            <div className={"flex min-h-0 flex-1"}>
                {comparing ? (
                    <BaselinePane scrollRef={baselineRef} onScroll={onBaselineScroll} />
                ) : null}
                <section
                    ref={currentRef}
                    aria-label={comparing ? "Current revision" : undefined}
                    className={"flex min-w-0 flex-1 flex-col"}
                >
                    {comparing ? <CurrentPaneHeader /> : null}
                    {children}
                </section>
            </div>
        </div>
    );
});
