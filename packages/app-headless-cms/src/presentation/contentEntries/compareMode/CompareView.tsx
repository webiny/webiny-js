import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { reaction } from "mobx";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { cn } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Skeleton } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as UpIcon } from "@webiny/icons/arrow_upward.svg";
import { ReactComponent as DownIcon } from "@webiny/icons/arrow_downward.svg";
import type { CmsContentEntryRevision } from "~/types.js";
import { useContentEntryFormPresenter } from "~/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { CompareModeFeature } from "./feature.js";
import { CompareModePanelActions } from "./CompareModePanelActions.js";
import { CompareForms } from "./CompareForms.js";
import type { CompareModePresenter } from "./abstractions.js";
import { ChangeKindTag } from "./changes/ChangeKindTag.js";
import { baselineLabel } from "./revisionLabel.js";
import { currentLabel } from "./revisionLabel.js";
import { revisionLabel } from "./revisionLabel.js";

/** How long scrolling stays unlinked after going to a change, so each form scrolls to its field. */
const GO_TO_PAUSE = 1000;

/**
 * Going to a change opens its field in the form, and the form focuses the field once it is
 * rendered. That focus goes back to the toolbar, so the field does not switch to its input and
 * keeps its marks and its outline.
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
                    // Back to the button that went to the change, so Enter goes to the next one.
                    const previous = event.relatedTarget as HTMLElement | null;
                    const back = previous && toolbar.contains(previous) ? previous : toolbar;
                    back.focus({ preventScroll: true });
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

const CompareToolbar = createReactiveComponent(() => {
    const { presenter } = useFeature(CompareModeFeature);
    const toolbarRef = useKeepFocus(presenter);
    const { vm } = presenter;
    const total = vm.changes.length;

    let navigation: React.ReactNode = null;
    if (total > 0) {
        const noun = total === 1 ? "change" : "changes";
        let position = `${total} ${noun}`;
        if (vm.activeIndex !== -1) {
            position = `${vm.activeIndex + 1} of ${total}`;
        }
        navigation = (
            <div className={"flex shrink-0 items-center gap-xs"}>
                <Text size={"sm"} className={"whitespace-nowrap text-neutral-strong tabular-nums"}>
                    {position}
                </Text>
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    icon={<UpIcon />}
                    aria-label={"Previous change"}
                    title={"Previous change"}
                    onClick={() => presenter.previous()}
                />
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    icon={<DownIcon />}
                    aria-label={"Next change"}
                    title={"Next change"}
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
            /*
             * The pane header above keeps 8px under its rule; the row takes that space back, so its
             * controls sit as far below the rule as above the row's own border.
             */
            className={
                "-mt-sm flex h-[48px] shrink-0 items-center gap-sm border-b-sm border-neutral-dimmed bg-neutral-base px-md outline-none"
            }
            data-testid={"cms.compare.toolbar"}
        >
            <SegmentedControl
                variant={"dimmed"}
                items={[
                    { value: "all", label: "All fields" },
                    { value: "changed", label: `Changed ${total}` }
                ]}
                value={vm.changedOnly ? "changed" : "all"}
                onChange={value => presenter.setChangedOnly(value === "changed")}
            />
            <div className={"flex-1"} />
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

interface RevisionsHeaderProps {
    baselineShown: boolean;
}

/**
 * The baseline picker over the left side, and the open revision over the right one. Without the
 * baseline side, both sit in one row: the open revision, then the one it is compared with.
 */
const RevisionsHeader = createReactiveComponent(({ baselineShown }: RevisionsHeaderProps) => {
    const { presenter } = useFeature(CompareModeFeature);
    const formPresenter = useContentEntryFormPresenter();
    const { vm } = presenter;
    const baseline = vm.baselineOptions.find(revision => revision.id === vm.baselineRevisionId);
    const { entry, isDirty } = formPresenter.vm;
    const meta = entry?.meta;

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

    const current = meta ? (
        <Tag
            variant={"neutral-light"}
            content={revisionLabel({ meta } as CmsContentEntryRevision)}
        />
    ) : null;
    const unsaved = isDirty ? <ChangeKindTag kind={"changed"} text={"Unsaved changes"} /> : null;

    if (!baselineShown) {
        return (
            <div
                className={
                    "flex h-[48px] shrink-0 items-center gap-sm border-b-sm border-neutral-dimmed bg-neutral-base px-md"
                }
            >
                {current}
                <Text size={"sm"} className={"shrink-0 text-neutral-strong"}>
                    compared with
                </Text>
                {picker}
                {unsaved}
            </div>
        );
    }

    return (
        <div
            className={
                "grid h-[48px] shrink-0 grid-cols-2 gap-x-md border-b-sm border-neutral-dimmed bg-neutral-base px-md"
            }
        >
            <div className={"flex min-w-0 items-center gap-sm"}>
                {picker}
                {baseline ? (
                    <Text size={"sm"} className={"truncate text-neutral-strong"}>
                        {`${savedText(baseline)} · read-only`}
                    </Text>
                ) : null}
            </div>
            <div className={"flex min-w-0 items-center gap-sm"}>
                {current}
                {unsaved}
                <Text size={"sm"} className={"truncate text-neutral-strong"}>
                    you are editing this
                </Text>
            </div>
        </div>
    );
});

interface CompareBodyProps {
    baselineShown: boolean;
}

/** Label and input widths of the placeholder fields, so they do not all look the same. */
const SKELETON_FIELDS = [
    ["w-1/4", "h-[32px]"],
    ["w-1/3", "h-[32px]"],
    ["w-1/5", "h-[96px]"],
    ["w-1/4", "h-[32px]"],
    ["w-2/5", "h-[64px]"]
] as const;

/** A form card with placeholder fields, as wide and padded as the card it stands in for. */
const FormSkeleton = () => (
    <div className={"flex min-w-0 flex-col gap-lg rounded-lg bg-neutral-base p-lg"}>
        {SKELETON_FIELDS.map(([label, input], index) => (
            <div key={index} className={"flex flex-col gap-xs"}>
                <Skeleton type={"text"} size={"sm"} className={label} />
                <Skeleton className={cn("w-full", input)} />
            </div>
        ))}
    </div>
);

/** Both revisions as cards, or why there is nothing to compare yet. */
const CompareBody = createReactiveComponent(({ baselineShown }: CompareBodyProps) => {
    const { presenter } = useFeature(CompareModeFeature);
    const formPresenter = useContentEntryFormPresenter();
    const { vm } = presenter;
    const currentForm = formPresenter.vm.form;

    let content: React.ReactNode;
    if (vm.error) {
        content = <Alert type={"danger"}>{vm.error}</Alert>;
    } else if (!vm.baselineRevisionId) {
        const message =
            vm.baselineOptions.length > 0
                ? "Pick a revision to compare with."
                : "This entry has no other revision to compare with.";
        content = (
            <Text size={"sm"} className={"text-neutral-muted"}>
                {message}
            </Text>
        );
    } else if (vm.loading || !vm.baselineForm || !vm.diff || !currentForm) {
        content = (
            <div
                className={cn("grid items-start gap-md", baselineShown && "grid-cols-2")}
                aria-busy={true}
                aria-label={"Loading the revision"}
                data-testid={"cms.compare.loading"}
            >
                {baselineShown ? <FormSkeleton /> : null}
                <FormSkeleton />
            </div>
        );
    } else {
        content = (
            <>
                {!vm.diff.hasChanges ? (
                    <Text size={"sm"} className={"mb-md block text-neutral-muted"}>
                        The revisions have the same values.
                    </Text>
                ) : null}
                <CompareForms
                    diff={vm.diff}
                    baselineForm={vm.baselineForm}
                    currentForm={currentForm}
                    changedOnly={vm.changedOnly}
                    baselineLabel={baselineLabel(vm)}
                    currentLabel={currentLabel(formPresenter.vm.entry?.meta?.version)}
                    baselineShown={baselineShown}
                />
            </>
        );
    }

    return (
        <div
            className={"min-h-0 flex-1 overflow-y-auto bg-neutral-light"}
            data-testid={"cms.compare.body"}
        >
            <div className={"p-md"}>{content}</div>
        </div>
    );
});

/**
 * The narrowest form area that fits both forms side by side, with room for a field in each. A
 * narrower one, like a form pane beside an open preview on a small screen, shows the open form
 * alone.
 */
const SIDE_BY_SIDE_MIN_WIDTH = 760;

/** True while the element is wide enough for both forms. It is only watched while comparing. */
const useSideBySide = (element: HTMLElement | null, comparing: boolean): boolean => {
    const [wide, setWide] = useState(true);
    useEffect(() => {
        if (!element || !comparing) {
            return;
        }
        const observer = new ResizeObserver(([entry]) => {
            setWide(entry.contentRect.width >= SIDE_BY_SIDE_MIN_WIDTH);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [element, comparing]);
    return wide;
};

interface CompareViewProps {
    /** The open revision's form, in its scroll container. */
    children: React.ReactNode;
    className?: string;
}

/**
 * The editor's form area. While compare mode is on, it shows both revisions as the editor renders
 * them, in one scroll: the baseline read-only on the left and the open revision on the right, with
 * a toolbar over them. Where there is no room for two forms, the open one shows its marks alone,
 * and the live preview can switch between the revisions. While compare mode is off, it shows the
 * form alone.
 */
export const CompareView = createReactiveComponent(({ children, className }: CompareViewProps) => {
    const { presenter } = useFeature(CompareModeFeature);
    const comparing = presenter.vm.enabled;
    const [element, setElement] = useState<HTMLDivElement | null>(null);
    const baselineShown = useSideBySide(element, comparing);

    if (!comparing) {
        return (
            <div ref={setElement} className={cn("flex min-w-0 flex-1 flex-col", className)}>
                {children}
            </div>
        );
    }

    return (
        <div
            ref={setElement}
            className={cn("flex min-w-0 flex-1 flex-col", className)}
            data-compare-view={true}
        >
            <CompareToolbar />
            <RevisionsHeader baselineShown={baselineShown} />
            <CompareBody baselineShown={baselineShown} />
        </div>
    );
});
