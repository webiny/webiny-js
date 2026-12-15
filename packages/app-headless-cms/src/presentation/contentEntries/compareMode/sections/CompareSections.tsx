import React from "react";
import { createContext } from "react";
import { useContext } from "react";
import { useMemo } from "react";
import { useState } from "react";
import { observer } from "mobx-react-lite";
import { useContainer } from "@webiny/app";
import { useFeature } from "@webiny/app";
import { FormViewRenderersProvider } from "@webiny/app-admin";
import { LayoutNodeRenderer } from "@webiny/app-admin";
import { useFormViewRenderers } from "@webiny/app-admin";
import type { IFieldVM } from "@webiny/app-admin";
import type { IFormVM } from "@webiny/app-admin";
import type { LayoutNodeVM } from "@webiny/app-admin";
import type { IObjectFieldVM } from "@webiny/app-admin/features/formModel/abstractions.js";
import { Checkbox } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as CollapseIcon } from "@webiny/icons/expand_less.svg";
import { ReactComponent as ExpandIcon } from "@webiny/icons/expand_more.svg";
import { cn } from "@webiny/admin-ui";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import type { IEntryChange } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "../feature.js";
import type { CompareModePresenter } from "../abstractions.js";
import { CompareHighlightContext } from "../CompareHighlightContext.js";
import type { ICompareHighlightContext } from "../CompareHighlightContext.js";
import { ChangeKindTag } from "../changes/ChangeKindTag.js";
import type { IListItem, IPair } from "./pairing.js";
import { isObjectField, pairFields, pairItems } from "./pairing.js";

interface ISections {
    diff: EntryDiff;
    changedOnly: boolean;
    baselineLabel: string;
    currentLabel: string;
    sides: Record<EntryDiffSide, ICompareHighlightContext>;
    presenter: CompareModePresenter.Interface;
}

const SectionsContext = createContext<ISections | null>(null);

const useSections = (): ISections => {
    const sections = useContext(SectionsContext);
    if (!sections) {
        throw new Error("useSections must be used inside CompareSections.");
    }
    return sections;
};

const READ_ONLY = [
    // A single line input draws its border on the element around it.
    "[&_div:has(>input)]:!border-transparent [&_div:has(>input)]:!bg-neutral-disabled [&_input]:!text-neutral-strong",
    "[&_textarea]:!border-transparent [&_textarea]:!bg-neutral-disabled [&_textarea]:!text-neutral-strong [&_textarea]:resize-none"
].join(" ");

/** Marks the changes in what it renders as one side of compare mode. */
const Side = ({ side, children }: { side: EntryDiffSide; children: React.ReactNode }) => {
    const { sides } = useSections();
    const content = (
        <CompareHighlightContext.Provider value={sides[side]}>
            {children}
        </CompareHighlightContext.Provider>
    );
    if (side === "current") {
        return content;
    }
    // The baseline is shown for reading. Its fields take no input, and look it: grey, no border.
    return (
        <div inert={true} className={READ_ONLY}>
            {content}
        </div>
    );
};

/** One field, with the renderer the form would use for it. */
const FieldCell = observer(({ field }: { field: IFieldVM }) => {
    const { fieldRenderers } = useFormViewRenderers();
    const Renderer = field.renderer ? fieldRenderers[field.renderer] : undefined;
    return Renderer ? <Renderer field={field} /> : null;
});

/** A whole layout, as the form renders it, for an item that is only on one side. */
const LayoutColumn = ({ layout }: { layout: LayoutNodeVM[] }) => {
    return (
        <div className={"flex flex-col gap-md"}>
            {layout.map((node, index) => (
                <LayoutNodeRenderer key={index} node={node} />
            ))}
        </div>
    );
};

/** Diagonal stripes where one side has nothing, so the other side's rows keep their place. */
const Hatch = ({ text, className }: { text?: string; className?: string }) => {
    return (
        <div
            className={cn(
                "flex h-full min-h-[40px] items-center justify-center rounded-md",
                className
            )}
            style={{
                backgroundImage:
                    "repeating-linear-gradient(135deg, var(--color-neutral-dimmed) 0 1px, transparent 1px 8px)"
            }}
            data-compare-placeholder={true}
        >
            {text ? (
                <Text size={"sm"} className={"rounded-sm bg-neutral-base px-xs text-neutral-muted"}>
                    {text}
                </Text>
            ) : null}
        </div>
    );
};

const HATCH = Symbol("hatch");

type Cell = React.ReactNode | typeof HATCH;

/** One row of a section: what each side shows at that height. */
interface IRow {
    key: string;
    baseline: Cell;
    current: Cell;
    /** How deep the row is, for its indent inside the card. */
    depth: number;
    kind: "header" | "field";
}

/** The paths a pair is at, to find its changes. */
const pairPaths = (pair: IPair<{ scopedName: string }>) => ({
    baseline: pair.baseline?.scopedName ?? null,
    current: pair.current?.scopedName ?? null
});

/** True when something changed at a path on either side, or inside it. */
const touches = (diff: EntryDiff, paths: { baseline: string | null; current: string | null }) => {
    return (
        (!!paths.baseline && diff.touches("baseline", paths.baseline)) ||
        (!!paths.current && diff.touches("current", paths.current))
    );
};

/** The changes at the paths, or inside them, on either side. */
const changesIn = (
    diff: EntryDiff,
    paths: { baseline: string | null; current: string | null }[]
) => {
    const inside = (path: string | null, at: string | null) => {
        return !!path && !!at && (path === at || path.startsWith(`${at}.`));
    };
    return diff.changes.filter(change => {
        return paths.some(at => {
            return (
                inside(change.currentPath, at.current) || inside(change.baselinePath, at.baseline)
            );
        });
    });
};

const changesText = (count: number): string => {
    return count === 1 ? "1 change" : `${count} changes`;
};

/** The name of a list item: its template, or the list's label and its number. */
const itemTitle = (field: IObjectFieldVM, entry: IListItem): string => {
    if (entry.item.templateId) {
        const template = field.availableTemplates.find(item => item.id === entry.item.templateId);
        if (template) {
            return template.label;
        }
    }
    return `${field.label ?? field.name} ${entry.index + 1}`;
};

const itemPaths = (pair: IPair<IObjectFieldVM>, item: IPair<IListItem>) => ({
    baseline:
        pair.baseline && item.baseline
            ? `${pair.baseline.scopedName}.${item.baseline.index}`
            : null,
    current:
        pair.current && item.current ? `${pair.current.scopedName}.${item.current.index}` : null
});

const SectionTitle = ({
    title,
    count,
    kind
}: {
    title: string;
    count?: number;
    /** For a list item that was added, removed or moved as a whole. */
    kind?: EntryDiffKind;
}) => {
    return (
        <div className={"flex items-center gap-sm"}>
            <Text size={"md"} className={"font-semibold text-neutral-primary"}>
                {title}
            </Text>
            {kind && kind !== "changed" ? <ChangeKindTag kind={kind} /> : null}
            {count ? (
                <Text size={"sm"} className={"text-neutral-muted"}>
                    {changesText(count)}
                </Text>
            ) : null}
        </div>
    );
};

const SubTitle = ({ title }: { title: string }) => {
    return (
        <Text as={"div"} size={"sm"} className={"font-semibold text-neutral-strong"}>
            {title}
        </Text>
    );
};

/**
 * The rows for paired fields, one row per field. An object goes on as a title row and the rows of
 * its fields, a list as a title row and the rows of each item. An item on one side only is one
 * row: the item on its side, stripes on the other.
 */
const fieldRows = (sections: ISections, pairs: IPair<IFieldVM>[], depth: number): IRow[] => {
    const { diff, changedOnly } = sections;
    const rows: IRow[] = [];
    for (const pair of pairs) {
        const paths = pairPaths(pair);
        if (changedOnly && !touches(diff, paths)) {
            continue;
        }
        const field = pair.current ?? pair.baseline;
        const baseline = isObjectField(pair.baseline) ? pair.baseline : null;
        const current = isObjectField(pair.current) ? pair.current : null;
        if (!field) {
            continue;
        }
        if (!isObjectField(field) || !(baseline || current)) {
            rows.push({
                key: pair.key,
                baseline: pair.baseline ? <FieldCell field={pair.baseline} /> : HATCH,
                current: pair.current ? <FieldCell field={pair.current} /> : HATCH,
                depth,
                kind: "field"
            });
            continue;
        }
        const title = <SubTitle title={field.label ?? field.name} />;
        rows.push({
            key: `${pair.key}:title`,
            baseline: baseline ? title : HATCH,
            current: current ? title : HATCH,
            depth,
            kind: "header"
        });
        if (!field.isList) {
            const children = fieldRows(
                sections,
                pairFields(baseline?.layout ?? null, current?.layout ?? null),
                depth + 1
            );
            rows.push(...children.map(row => ({ ...row, key: `${pair.key}.${row.key}` })));
            continue;
        }
        const list = { key: pair.key, baseline, current };
        for (const item of pairItems(baseline, current)) {
            rows.push(...itemRows(sections, list, item, depth + 1));
        }
    }
    return rows;
};

/** The rows of one list item inside a card. */
const itemRows = (
    sections: ISections,
    list: IPair<IObjectFieldVM>,
    item: IPair<IListItem>,
    depth: number
): IRow[] => {
    const { diff, changedOnly } = sections;
    const paths = itemPaths(list, item);
    if (changedOnly && !touches(diff, paths)) {
        return [];
    }
    const field = (list.current ?? list.baseline) as IObjectFieldVM;
    const entry = (item.current ?? item.baseline) as IListItem;
    const title = <SubTitle title={itemTitle(field, entry)} />;
    const key = `${list.key}:${item.key}`;
    if (!item.baseline || !item.current) {
        const whole = (
            <div className={"flex flex-col gap-sm"}>
                {title}
                <LayoutColumn layout={entry.item.layout} />
            </div>
        );
        return [
            {
                key,
                baseline: item.baseline ? whole : HATCH,
                current: item.current ? whole : HATCH,
                depth,
                kind: "field"
            }
        ];
    }
    const children = fieldRows(
        sections,
        pairFields(item.baseline.item.layout, item.current.item.layout),
        depth + 1
    );
    return [
        { key: `${key}:title`, baseline: title, current: title, depth, kind: "header" },
        ...children.map(row => ({ ...row, key: `${key}.${row.key}` }))
    ];
};

/** What a missing side says in its stripes: "Not in v1". */
const missingText = (sections: ISections, side: EntryDiffSide): string => {
    return `Not in ${side === "baseline" ? sections.baselineLabel : sections.currentLabel}`;
};

const CELL = "bg-neutral-base px-lg";

/**
 * A card on each side, with the same rows, so a field and its old value are at the same height.
 * A side without the section gets stripes the height of the other side's card.
 */
/** "Viewed" and the collapse button, at the end of a card's title on the open revision. */
const CardControls = ({
    changes,
    viewed,
    open,
    onViewed,
    onToggle
}: {
    changes: IEntryChange[];
    viewed: boolean;
    open: boolean;
    onViewed: (viewed: boolean) => void;
    onToggle: () => void;
}) => {
    return (
        <div className={"flex shrink-0 items-center gap-xs"}>
            {changes.length > 0 ? (
                <div className={"shrink-0"} data-testid={"cms.compare.viewed"}>
                    <Checkbox label={"Viewed"} checked={viewed} onChange={onViewed} />
                </div>
            ) : null}
            <IconButton
                variant={"ghost"}
                size={"sm"}
                icon={open ? <CollapseIcon /> : <ExpandIcon />}
                aria-label={open ? "Collapse" : "Expand"}
                aria-expanded={open}
                onClick={onToggle}
            />
        </div>
    );
};

/**
 * A card on each side, with the same rows, so a field and its old value are at the same height.
 * A side without the section gets stripes the height of the other side's card.
 *
 * "Viewed" on the open revision's card marks its changes as viewed and collapses both sides. The
 * chevron opens or closes it by hand. Going to a change in a closed card opens it.
 */
const CardPair = observer(
    ({
        id,
        title,
        rows,
        missing,
        changes
    }: {
        id: string;
        title: React.ReactNode;
        rows: IRow[];
        missing?: EntryDiffSide;
        changes: IEntryChange[];
    }) => {
        const sections = useSections();
        const { presenter } = sections;
        const [toggled, setToggled] = useState<boolean | null>(null);
        const viewed = changes.length > 0 && changes.every(change => presenter.isViewed(change));
        const active = changes.some(change => change.id === presenter.vm.activeChangeId);
        const open = active || (toggled ?? !viewed);
        const shown = open ? rows : [];
        const changeIds = changes.map(change => change.id).join(" ");

        const controls = (
            <CardControls
                changes={changes}
                viewed={viewed}
                open={open}
                onViewed={checked => {
                    presenter.setViewed(
                        changes.map(change => change.id),
                        checked
                    );
                    setToggled(null);
                }}
                onToggle={() => setToggled(!open)}
            />
        );
        const heading = (side: EntryDiffSide) => (
            <div className={"flex min-h-[32px] items-center justify-between gap-sm"}>
                {title}
                {side === "current" || missing === "current" ? controls : null}
            </div>
        );

        if (missing) {
            const present: EntryDiffSide = missing === "baseline" ? "current" : "baseline";
            const card = (
                <div key={present} className={cn(CELL, "rounded-lg py-md")}>
                    <div className={cn(open && "mb-sm")}>{heading(present)}</div>
                    <Side side={present}>
                        <div className={"flex flex-col gap-sm"}>
                            {shown.map(row => {
                                const content = row[present];
                                return content === HATCH ? null : (
                                    <div key={row.key} style={{ paddingLeft: row.depth * 16 }}>
                                        {content}
                                    </div>
                                );
                            })}
                        </div>
                    </Side>
                </div>
            );
            const hatch = (
                <Hatch
                    key={missing}
                    className={"rounded-lg"}
                    text={missingText(sections, missing)}
                />
            );
            return (
                <div
                    className={"grid grid-cols-2 gap-x-md"}
                    data-compare-section={id}
                    data-compare-change-ids={changeIds || undefined}
                >
                    {missing === "baseline" ? [hatch, card] : [card, hatch]}
                </div>
            );
        }

        const header = (side: EntryDiffSide) => (
            <div
                key={`${side}:header`}
                className={cn(
                    CELL,
                    "rounded-t-lg pt-md pb-sm",
                    shown.length === 0 && "rounded-b-lg pb-md"
                )}
            >
                {heading(side)}
            </div>
        );

        const cell = (row: IRow, side: EntryDiffSide, index: number) => {
            const content = row[side];
            return (
                <div
                    key={`${row.key}:${side}`}
                    className={cn(
                        CELL,
                        "py-sm",
                        index === shown.length - 1 && "rounded-b-lg pb-lg"
                    )}
                    data-compare-row={row.kind}
                >
                    <div
                        style={{ paddingLeft: row.depth * 16 }}
                        className={cn(
                            "h-full",
                            row.depth > 0 && "border-l-sm border-neutral-dimmed"
                        )}
                    >
                        {content === HATCH ? <Hatch /> : <Side side={side}>{content}</Side>}
                    </div>
                </div>
            );
        };

        return (
            <div
                className={"grid grid-cols-2 gap-x-md"}
                data-compare-section={id}
                data-compare-change-ids={changeIds || undefined}
            >
                {header("baseline")}
                {header("current")}
                {shown.flatMap((row, index) => [
                    cell(row, "baseline", index),
                    cell(row, "current", index)
                ])}
            </div>
        );
    }
);

type Section =
    | { kind: "fields"; key: string; pairs: IPair<IFieldVM>[] }
    | { kind: "object"; key: string; pair: IPair<IObjectFieldVM> }
    | { kind: "list"; key: string; pair: IPair<IObjectFieldVM> };

/**
 * The cards of the form: the top level fields that are not objects in "Entry fields" cards, a
 * card for each object, and a card for each item of a list.
 */
const toSections = (pairs: IPair<IFieldVM>[]): Section[] => {
    const sections: Section[] = [];
    let fields: IPair<IFieldVM>[] = [];
    const flush = () => {
        if (fields.length > 0) {
            sections.push({ kind: "fields", key: `fields:${fields[0].key}`, pairs: fields });
            fields = [];
        }
    };
    for (const pair of pairs) {
        const field = pair.current ?? pair.baseline;
        if (!isObjectField(field)) {
            fields.push(pair);
            continue;
        }
        flush();
        const objects = pair as IPair<IObjectFieldVM>;
        sections.push({ kind: field.isList ? "list" : "object", key: pair.key, pair: objects });
    }
    flush();
    return sections;
};

const FieldsSection = observer(({ section }: { section: Extract<Section, { kind: "fields" }> }) => {
    const sections = useSections();
    const rows = fieldRows(sections, section.pairs, 0);
    if (rows.length === 0) {
        return null;
    }
    const changes = changesIn(sections.diff, section.pairs.map(pairPaths));
    return (
        <CardPair
            id={section.key}
            title={<SectionTitle title={"Entry fields"} count={changes.length} />}
            rows={rows}
            changes={changes}
        />
    );
});

const ObjectSection = observer(({ section }: { section: Extract<Section, { kind: "object" }> }) => {
    const sections = useSections();
    const { pair } = section;
    const paths = pairPaths(pair);
    if (sections.changedOnly && !touches(sections.diff, paths)) {
        return null;
    }
    const field = (pair.current ?? pair.baseline) as IObjectFieldVM;
    const rows = fieldRows(
        sections,
        pairFields(pair.baseline?.layout ?? null, pair.current?.layout ?? null),
        0
    );
    const changes = changesIn(sections.diff, [paths]);
    const title = <SectionTitle title={field.label ?? field.name} count={changes.length} />;
    const missing = !pair.baseline ? "baseline" : !pair.current ? "current" : undefined;
    return (
        <CardPair id={section.key} title={title} rows={rows} missing={missing} changes={changes} />
    );
});

/** "Content  7 items" over the cards of a list's items, on each side. */
const ListHeader = ({ field, pair }: { field: IObjectFieldVM; pair: IPair<IObjectFieldVM> }) => {
    const side = (list: IObjectFieldVM | null) => (
        <div className={"flex items-center gap-sm px-xs"}>
            <Text size={"md"} className={"font-semibold text-neutral-primary"}>
                {field.label ?? field.name}
            </Text>
            {list ? (
                <Text
                    size={"sm"}
                    className={"rounded-sm bg-neutral-dimmed px-xs text-neutral-strong"}
                >
                    {list.items.length === 1 ? "1 item" : `${list.items.length} items`}
                </Text>
            ) : null}
        </div>
    );
    return (
        <div className={"grid grid-cols-2 gap-x-md"}>
            {side(pair.baseline)}
            {side(pair.current)}
        </div>
    );
};

const ListSection = observer(({ section }: { section: Extract<Section, { kind: "list" }> }) => {
    const sections = useSections();
    const { pair } = section;
    if (sections.changedOnly && !touches(sections.diff, pairPaths(pair))) {
        return null;
    }
    const field = (pair.current ?? pair.baseline) as IObjectFieldVM;
    const cards: React.ReactNode[] = [];
    for (const item of pairItems(pair.baseline, pair.current)) {
        const paths = itemPaths(pair, item);
        if (sections.changedOnly && !touches(sections.diff, paths)) {
            continue;
        }
        const entry = (item.current ?? item.baseline) as IListItem;
        const kind = paths.current
            ? sections.diff.current.get(paths.current)
            : sections.diff.baseline.get(paths.baseline ?? "");
        const changes = changesIn(sections.diff, [paths]);
        const title = (
            <SectionTitle title={itemTitle(field, entry)} count={changes.length} kind={kind} />
        );
        const missing = !item.baseline ? "baseline" : !item.current ? "current" : undefined;
        let rows: IRow[];
        if (missing) {
            const layout = entry.item.layout;
            const present = missing === "baseline" ? "current" : "baseline";
            rows = [
                {
                    key: "whole",
                    baseline: present === "baseline" ? <LayoutColumn layout={layout} /> : HATCH,
                    current: present === "current" ? <LayoutColumn layout={layout} /> : HATCH,
                    depth: 0,
                    kind: "field"
                }
            ];
        } else {
            rows = fieldRows(
                sections,
                pairFields(item.baseline!.item.layout, item.current!.item.layout),
                0
            );
        }
        cards.push(
            <CardPair
                key={item.key}
                id={`${section.key}:${item.key}`}
                title={title}
                rows={rows}
                missing={missing}
                changes={changes}
            />
        );
    }
    return (
        <div className={"flex flex-col gap-md"}>
            <ListHeader field={field} pair={pair} />
            {cards}
        </div>
    );
});

interface CompareSectionsProps {
    diff: EntryDiff;
    baselineForm: IFormVM;
    currentForm: IFormVM;
    changedOnly: boolean;
    activePath: string | null;
    activeBaselinePath: string | null;
    baselineLabel: string;
    currentLabel: string;
}

/**
 * Both revisions in one column of cards, the baseline on the left and the open revision on the
 * right. The two sides of a card have the same rows, so a field and its old value are always at
 * the same height, and one scroll moves both.
 */
export const CompareSections = observer((props: CompareSectionsProps) => {
    const { diff, baselineForm, currentForm, changedOnly } = props;
    const container = useContainer();
    const { presenter } = useFeature(CompareModeFeature);

    const sides = useMemo(() => {
        const common = { diff, container, changedOnly, baselineLabel: props.baselineLabel };
        const viewedAt = (side: EntryDiffSide) => (path: string) => {
            return diff.changes.some(change => {
                const at = side === "baseline" ? change.baselinePath : change.currentPath;
                return at === path && presenter.isViewed(change);
            });
        };
        return {
            baseline: {
                ...common,
                side: "baseline" as const,
                activePath: props.activeBaselinePath,
                isViewedAt: viewedAt("baseline")
            },
            current: {
                ...common,
                side: "current" as const,
                activePath: props.activePath,
                isViewedAt: viewedAt("current")
            }
        };
    }, [
        presenter,
        diff,
        container,
        changedOnly,
        props.baselineLabel,
        props.activePath,
        props.activeBaselinePath
    ]);

    const value: ISections = {
        diff,
        changedOnly,
        baselineLabel: props.baselineLabel,
        currentLabel: props.currentLabel,
        sides,
        presenter
    };

    const sections = toSections(pairFields(baselineForm.layout, currentForm.layout));

    return (
        <FormViewRenderersProvider>
            <SectionsContext.Provider value={value}>
                <div className={"flex flex-col gap-md"} data-testid={"cms.compare.sections"}>
                    {sections.map(section => {
                        if (section.kind === "fields") {
                            return <FieldsSection key={section.key} section={section} />;
                        }
                        if (section.kind === "object") {
                            return <ObjectSection key={section.key} section={section} />;
                        }
                        return <ListSection key={section.key} section={section} />;
                    })}
                </div>
            </SectionsContext.Provider>
        </FormViewRenderersProvider>
    );
});
