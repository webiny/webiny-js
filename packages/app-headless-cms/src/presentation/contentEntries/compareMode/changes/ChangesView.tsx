import React from "react";
import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Kbd } from "@webiny/admin-ui";
import { Loader } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { Select } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as UpIcon } from "@webiny/icons/arrow_upward.svg";
import { ReactComponent as DownIcon } from "@webiny/icons/arrow_downward.svg";
import { ReactComponent as RestoreIcon } from "@webiny/icons/history.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete_outline.svg";
import { statuses } from "~/admin/constants.js";
import type { CmsContentEntryRevision } from "~/types.js";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "../feature.js";
import { CompareModePanelActions } from "../CompareModePanelActions.js";
import type { CompareModePresenter } from "../abstractions.js";
import { ChangeCard } from "./ChangeCard.js";
import { CHANGE_KIND_LABELS } from "./ChangeKindTag.js";

const statusLabels: Record<string, string> = statuses;

const revisionLabel = (revision: CmsContentEntryRevision): string => {
    const status = statusLabels[revision.meta.status] || revision.meta.status;
    return `v${revision.meta.version} · ${status}`;
};

interface IGroup {
    key: string;
    title: string;
    changes: IEntryChange[];
}

/** Changes in a row with the same top level field are one group; top level fields are "Entry fields". */
const groupChanges = (changes: IEntryChange[]): IGroup[] => {
    const groups: IGroup[] = [];
    for (const change of changes) {
        const key = change.group?.fieldId ?? "";
        const last = groups[groups.length - 1];
        if (last && last.key === key) {
            last.changes.push(change);
            continue;
        }
        const title = change.group?.label ?? "Entry fields";
        groups.push({ key, title, changes: [change] });
    }
    return groups;
};

/** True when a key press is typing into a field, not a shortcut. */
const isTyping = (event: KeyboardEvent): boolean => {
    const target = event.target as HTMLElement | null;
    if (!target) {
        return false;
    }
    const tag = target.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
};

/** J and K go to the next and the previous change while the panel is open. */
const useChangeShortcuts = (presenter: CompareModePresenter.Interface) => {
    useEffect(() => {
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
    }, [presenter]);
};

interface RestoreButtonProps {
    presenter: CompareModePresenter.Interface;
    change: IEntryChange;
}

/** Undoes a change: "Remove" for an added item, "Restore" for anything else that can be undone. */
const RestoreButton = ({ presenter, change }: RestoreButtonProps) => {
    if (!presenter.canRestore(change)) {
        return null;
    }
    const added = change.kind === "added";
    return (
        <Button
            variant={"ghost"}
            size={"sm"}
            icon={added ? <DeleteIcon /> : <RestoreIcon />}
            text={added ? "Remove" : "Restore"}
            onClick={event => {
                event.stopPropagation();
                presenter.restore(change.id);
            }}
            data-testid={"cms.changes-panel.restore"}
        />
    );
};

interface ChangesViewProps {
    /** The header row, with the button that closes the view. */
    header: React.ReactNode;
}

/**
 * What compare mode shows beside the form: the changes since the baseline revision, one card
 * each, grouped by the top level field they are in. A card moves the form to its field.
 */
export const ChangesView = createReactiveComponent(({ header }: ChangesViewProps) => {
    const { presenter } = useFeature(CompareModeFeature);
    const { vm } = presenter;
    useChangeShortcuts(presenter);

    let picker: React.ReactNode = null;
    if (vm.baselineOptions.length > 0) {
        const options = vm.baselineOptions.map(revision => ({
            value: revision.id,
            label: revisionLabel(revision)
        }));
        picker = (
            <Select
                label={"Baseline"}
                size={"md"}
                value={vm.baselineRevisionId ?? undefined}
                placeholder={"Pick a revision"}
                onChange={value => presenter.selectBaseline(value)}
                options={options}
            />
        );
    }

    const counts = vm.diff?.counts;
    const total = vm.diff?.changes.length ?? 0;

    let filter: React.ReactNode = null;
    if (counts && total > 0) {
        const kinds = (["changed", "added", "removed", "moved"] as const).filter(kind => {
            return counts[kind] > 0 || (kind !== "moved" && vm.filter === kind);
        });
        const items = [
            { value: "all", label: `All ${total}` },
            ...kinds.map(kind => ({
                value: kind,
                label: `${CHANGE_KIND_LABELS[kind]} ${counts[kind]}`
            }))
        ];
        filter = (
            <SegmentedControl
                items={items}
                value={vm.filter}
                onChange={value => presenter.setFilter(value as CompareModePresenter.Filter)}
            />
        );
    }

    let navigation: React.ReactNode = null;
    if (vm.changes.length > 0) {
        const position = vm.activeIndex === -1 ? "–" : String(vm.activeIndex + 1);
        navigation = (
            <div className={"flex items-center gap-xs"}>
                <Text size={"sm"} className={"text-neutral-strong"}>
                    {`${position} of ${vm.changes.length}`}
                </Text>
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    icon={<UpIcon />}
                    aria-label={"Previous change"}
                    onClick={() => presenter.previous()}
                />
                <IconButton
                    variant={"ghost"}
                    size={"sm"}
                    icon={<DownIcon />}
                    aria-label={"Next change"}
                    onClick={() => presenter.next()}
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
    } else if (vm.loading || !vm.diff) {
        content = <Loader size={"md"} />;
    } else if (!vm.diff.hasChanges) {
        content = (
            <Text size={"sm"} className={"text-neutral-muted"}>
                The revisions have the same values.
            </Text>
        );
    } else {
        content = groupChanges(vm.changes).map((group, index) => (
            <section key={`${group.key}-${index}`} className={"flex flex-col gap-sm"}>
                <h3 className={"text-xs font-semibold uppercase text-neutral-strong"}>
                    {group.title}
                </h3>
                {group.changes.map(change => (
                    <ChangeCard
                        key={change.id}
                        change={change}
                        active={change.id === vm.activeChangeId}
                        onSelect={() => presenter.goTo(change.id)}
                        actions={<RestoreButton presenter={presenter} change={change} />}
                    />
                ))}
            </section>
        ));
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
        <div className={"flex h-full w-full flex-col bg-neutral-base"} data-changes-panel={true}>
            <div className={"flex shrink-0 items-center gap-sm p-sm pb-0"}>
                <div className={"min-w-0 flex-1"}>{header}</div>
                {navigation}
            </div>
            <div
                className={
                    "flex shrink-0 flex-col gap-sm border-b-sm border-neutral-dimmed px-md pb-md"
                }
            >
                {picker}
                {filter}
            </div>
            <div
                className={"flex min-h-0 flex-1 flex-col gap-lg overflow-y-auto p-md"}
                data-testid={"cms.changes-panel.list"}
            >
                {content}
            </div>
            <div
                className={
                    "flex shrink-0 items-center gap-sm border-t-sm border-neutral-dimmed px-md py-sm"
                }
            >
                <Kbd keys={"J"} label={"J"} />
                <Kbd keys={"K"} label={"K"} />
                <Text size={"sm"} className={"flex-1 text-neutral-strong"}>
                    next and previous change
                </Text>
                {actions}
            </div>
        </div>
    );
});
