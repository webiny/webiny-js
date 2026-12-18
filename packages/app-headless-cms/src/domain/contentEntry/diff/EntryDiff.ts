import isEqual from "lodash/isEqual.js";
import { parseIdentifier } from "@webiny/utils/parseIdentifier.js";
import type { CmsDynamicZoneTemplate } from "~/types.js";
import type { CmsModelField } from "~/types.js";

/**
 * - `changed`: the value is different.
 * - `added`: a list item that is only in the current values.
 * - `removed`: a list item that is only in the baseline values. In the current values, the list
 *   the item was removed from carries it, since the item itself is not there.
 * - `moved`: a list item that is in both, at a different place in the list.
 */
export type EntryDiffKind = "changed" | "added" | "removed" | "moved";

/** `current` is the revision being looked at, `baseline` the one it is compared with. */
export type EntryDiffSide = "current" | "baseline";

/**
 * One change, as the changes panel lists it: a field whose value changed, or a list item that was
 * added, removed or moved. The fields inside an added or removed item are not listed again.
 */
export interface IEntryChange {
    /** Unique in one diff: the kind and the path the change is at. */
    id: string;
    kind: EntryDiffKind;
    /** The field that changed. For a list item, the list field. */
    field: CmsModelField;
    /** For a dynamic zone item, its template. */
    template: CmsDynamicZoneTemplate | null;
    /**
     * Where the change is, outermost first, without the top level field: for `content.0.title`,
     * the item's name (`Hero`). Empty for a top level field.
     */
    trail: string[];
    /** The changed field's label, or the item's name: its template, or `Item` in an object list. */
    label: string;
    /** The top level field the change is in, when it is inside one. `null` for a top level field. */
    group: CmsModelField | null;
    /** The path on each side. `null` on the side the value is not on. */
    baselinePath: string | null;
    currentPath: string | null;
    baselineValue: unknown;
    currentValue: unknown;
    /** For a list item: the path of its list, and its index on each side. */
    item: IEntryChangeItem | null;
}

export interface IEntryChangeItem {
    listPath: IPaths;
    baselineIndex: number | null;
    currentIndex: number | null;
}

type Values = Record<string, unknown>;

interface IChanges {
    current: Map<string, EntryDiffKind>;
    baseline: Map<string, EntryDiffKind>;
    list: IEntryChange[];
}

export interface IPaths {
    baseline: string;
    current: string;
}

/** Where a field is: the names above it, and the top level field it is in. */
interface IContext {
    trail: string[];
    group: CmsModelField | null;
    template: CmsDynamicZoneTemplate | null;
}

type ItemComparer = (
    changes: IChanges,
    baseline: Values,
    current: Values,
    paths: IPaths,
    context: IContext
) => void;

/** The name of a list item, from its values. */
type ItemNamer = (item: Values) => { label: string; template: CmsDynamicZoneTemplate | null };

const TEMPLATE_ID = "_templateId";

/**
 * The fields that differ between two revisions of an entry. A path is the form field's
 * `scopedName`: field IDs joined with dots, with the item index inside lists (`content.2.title`).
 *
 * Only field values are compared: meta data is not in `values`, and values of fields the model no
 * longer has are ignored. List items of object and dynamic zone fields are matched by their `_id`,
 * so an item that was added, removed or moved is marked on its own, and the fields inside a
 * matched item are compared one by one. Every other field is compared as a whole.
 */
export class EntryDiff {
    private constructor(
        /** Changed paths in the current values. */
        public readonly current: ReadonlyMap<string, EntryDiffKind>,
        /** Changed paths in the baseline values. */
        public readonly baseline: ReadonlyMap<string, EntryDiffKind>,
        /** Every change, in the order of the current values. Removed items follow their list. */
        public readonly changes: readonly IEntryChange[]
    ) {}

    static compare(
        fields: CmsModelField[],
        baseline: Values | null | undefined,
        current: Values | null | undefined
    ): EntryDiff {
        const changes: IChanges = { current: new Map(), baseline: new Map(), list: [] };
        const paths: IPaths = { baseline: "", current: "" };
        const context: IContext = { trail: [], group: null, template: null };
        EntryDiff.compareFields(changes, fields, baseline ?? {}, current ?? {}, paths, context);
        return new EntryDiff(changes.current, changes.baseline, changes.list);
    }

    get hasChanges(): boolean {
        return this.current.size > 0 || this.baseline.size > 0;
    }

    /** The number of changes of each kind. */
    get counts(): Record<EntryDiffKind, number> {
        const counts: Record<EntryDiffKind, number> = {
            changed: 0,
            added: 0,
            removed: 0,
            moved: 0
        };
        for (const change of this.changes) {
            counts[change.kind]++;
        }
        return counts;
    }

    /**
     * How the field at `path` changed on one side. A field inside a value that changed as a whole,
     * like an added list item or a dynamic zone with another template, changed too. A field inside
     * a list that only lost or moved an item did not.
     */
    changeAt(side: EntryDiffSide, path: string): EntryDiffKind | undefined {
        const changes = this[side];
        const own = changes.get(path);
        if (own) {
            return own;
        }
        const parts = path.split(".");
        for (let length = parts.length - 1; length > 0; length--) {
            const parentParts = parts.slice(0, length);
            const parentPath = parentParts.join(".");
            const kind = changes.get(parentPath);
            if (kind === "added" || kind === "changed") {
                return kind;
            }
        }
        return undefined;
    }

    /**
     * Every change inside the value at `path` on one side, like a list item: edited fields, and
     * items added to, removed from or moved in the lists inside it.
     */
    allChangesInside(side: EntryDiffSide, path: string): IEntryChange[] {
        const prefix = `${path}.`;
        return this.changes.filter(change => {
            const own = side === "baseline" ? change.baselinePath : change.currentPath;
            if (own) {
                return own.startsWith(prefix);
            }
            // An item that is on the other side only is in its list on this side.
            return !!change.item?.listPath[side].startsWith(prefix);
        });
    }

    /** The items removed from the list at `path` on the current side. */
    removedFrom(path: string): IEntryChange[] {
        return this.changes.filter(change => {
            return change.kind === "removed" && change.item?.listPath.current === path;
        });
    }

    /** The items added to the list at `path` on the baseline side. */
    addedTo(path: string): IEntryChange[] {
        return this.changes.filter(change => {
            return change.kind === "added" && change.item?.listPath.baseline === path;
        });
    }

    /** The items moved inside or out of the list at `path` on `side`. */
    movedIn(side: EntryDiffSide, path: string): IEntryChange[] {
        return this.changes.filter(change => {
            return change.kind === "moved" && change.item?.listPath[side] === path;
        });
    }

    /**
     * True when something changed at `path` on one side, inside it, or around it: the field
     * changed, a field inside it changed, or it is inside a value that changed as a whole. On the
     * baseline side, the fields of a removed item count too.
     */
    touches(side: EntryDiffSide, path: string): boolean {
        if (this.changeAt(side, path)) {
            return true;
        }
        if (side === "baseline") {
            const parts = path.split(".");
            for (let length = parts.length - 1; length > 0; length--) {
                if (this.baseline.get(parts.slice(0, length).join(".")) === "removed") {
                    return true;
                }
            }
        }
        const prefix = `${path}.`;
        for (const changed of this[side].keys()) {
            if (changed.startsWith(prefix)) {
                return true;
            }
        }
        return false;
    }

    private static compareFields(
        changes: IChanges,
        fields: CmsModelField[],
        baseline: Values,
        current: Values,
        prefix: IPaths,
        context: IContext
    ): void {
        for (const field of fields) {
            const paths: IPaths = {
                baseline: `${prefix.baseline}${field.fieldId}`,
                current: `${prefix.current}${field.fieldId}`
            };
            EntryDiff.compareField(
                changes,
                field,
                baseline[field.fieldId],
                current[field.fieldId],
                paths,
                context
            );
        }
    }

    private static compareField(
        changes: IChanges,
        field: CmsModelField,
        baseline: unknown,
        current: unknown,
        paths: IPaths,
        context: IContext
    ): void {
        // Fields inside this one are in its group, or in this field's own when it is top level.
        const group = context.group ?? field;
        const inner = (trail: string[]): IContext => ({ trail, group, template: null });

        const childFields = field.settings?.fields ?? [];
        if (field.type === "object" && childFields.length > 0) {
            const compareItem: ItemComparer = (itemChanges, b, c, itemPaths, itemContext) => {
                const childPrefix = EntryDiff.childPrefix(itemPaths);
                EntryDiff.compareFields(itemChanges, childFields, b, c, childPrefix, itemContext);
            };
            if (field.list) {
                const nameItem: ItemNamer = () => ({ label: "Item", template: null });
                EntryDiff.compareList(changes, field, baseline, current, paths, context, {
                    compareItem,
                    nameItem
                });
                return;
            }
            // A nested object adds its label to the trail. A top level one is the group itself.
            const trail = context.group ? [...context.trail, field.label] : context.trail;
            const baselineValues = EntryDiff.asValues(baseline);
            const currentValues = EntryDiff.asValues(current);
            compareItem(changes, baselineValues, currentValues, paths, inner(trail));
            return;
        }

        if (field.type === "dynamicZone") {
            const templates = field.settings?.templates ?? [];
            const compareItem: ItemComparer = (itemChanges, b, c, itemPaths, itemContext) => {
                EntryDiff.compareTemplated(itemChanges, field, templates, b, c, itemPaths, {
                    own: itemContext,
                    inside: itemContext
                });
            };
            if (field.list) {
                const nameItem: ItemNamer = item => {
                    const template = templates.find(t => t.id === item[TEMPLATE_ID]) ?? null;
                    return { label: template?.name ?? "Item", template };
                };
                EntryDiff.compareList(changes, field, baseline, current, paths, context, {
                    compareItem,
                    nameItem
                });
                return;
            }
            if (EntryDiff.isEmpty(baseline) && EntryDiff.isEmpty(current)) {
                return;
            }
            const trail = context.group ? [...context.trail, field.label] : context.trail;
            const baselineValues = EntryDiff.asValues(baseline);
            const currentValues = EntryDiff.asValues(current);
            // Another template is a change to the zone itself, where the zone is. The fields of
            // the same template are inside the zone.
            const contexts = { own: context, inside: inner(trail) };
            EntryDiff.compareTemplated(
                changes,
                field,
                templates,
                baselineValues,
                currentValues,
                paths,
                contexts
            );
            return;
        }

        if (field.type === "ref") {
            const baselineRefs = EntryDiff.normalizeRefs(baseline);
            const currentRefs = EntryDiff.normalizeRefs(current);
            if (!isEqual(baselineRefs, currentRefs)) {
                EntryDiff.markChanged(changes, field, paths, context, baseline, current);
            }
            return;
        }

        if (!EntryDiff.isSameValue(baseline, current)) {
            EntryDiff.markChanged(changes, field, paths, context, baseline, current);
        }
    }

    /** A dynamic zone value: another template is another value; the same one compares its fields. */
    private static compareTemplated(
        changes: IChanges,
        field: CmsModelField,
        templates: CmsDynamicZoneTemplate[],
        baseline: Values,
        current: Values,
        paths: IPaths,
        contexts: { own: IContext; inside: IContext }
    ): void {
        const templateId = current[TEMPLATE_ID];
        const template = templates.find(t => t.id === templateId) ?? null;
        if (baseline[TEMPLATE_ID] !== templateId || !template) {
            if (!isEqual(baseline, current)) {
                EntryDiff.markChanged(
                    changes,
                    field,
                    paths,
                    { ...contexts.own, template },
                    baseline,
                    current
                );
            }
            return;
        }
        const childPrefix = EntryDiff.childPrefix(paths);
        const itemContext = { ...contexts.inside, template };
        EntryDiff.compareFields(
            changes,
            template.fields ?? [],
            baseline,
            current,
            childPrefix,
            itemContext
        );
    }

    private static compareList(
        changes: IChanges,
        field: CmsModelField,
        baseline: unknown,
        current: unknown,
        paths: IPaths,
        context: IContext,
        items: { compareItem: ItemComparer; nameItem: ItemNamer }
    ): void {
        const baselineItems = EntryDiff.asList(baseline);
        const currentItems = EntryDiff.asList(current);
        const group = context.group ?? field;
        // A nested list adds its label to the trail. A top level one is the group itself.
        const trail = context.group ? [...context.trail, field.label] : context.trail;

        const itemChange = (
            kind: EntryDiffKind,
            item: Values,
            indexes: { baseline: number | null; current: number | null },
            values: { baseline: unknown; current: unknown }
        ): IEntryChange => {
            const name = items.nameItem(item);
            const baselinePath =
                indexes.baseline === null ? null : `${paths.baseline}.${indexes.baseline}`;
            const currentPath =
                indexes.current === null ? null : `${paths.current}.${indexes.current}`;
            return {
                id: `${kind}:${currentPath ?? `${baselinePath}@baseline`}`,
                kind,
                field,
                template: name.template,
                trail,
                label: name.label,
                group,
                baselinePath,
                currentPath,
                baselineValue: values.baseline,
                currentValue: values.current,
                item: {
                    listPath: paths,
                    baselineIndex: indexes.baseline,
                    currentIndex: indexes.current
                }
            };
        };

        const baselineIndexByKey = new Map<string, number>();
        baselineItems.forEach((item, index) => {
            const key = EntryDiff.itemKey(item, index);
            baselineIndexByKey.set(key, index);
        });

        // Pairs of [baseline index, current index], in current order.
        const matched: [number, number][] = [];
        const matchedBaseline = new Set<number>();
        const added = new Set<number>();

        currentItems.forEach((item, index) => {
            const key = EntryDiff.itemKey(item, index);
            const baselineIndex = baselineIndexByKey.get(key);
            if (baselineIndex === undefined || matchedBaseline.has(baselineIndex)) {
                changes.current.set(`${paths.current}.${index}`, "added");
                added.add(index);
                return;
            }
            matchedBaseline.add(baselineIndex);
            matched.push([baselineIndex, index]);
        });

        const baselineOrder = matched.map(([baselineIndex]) => baselineIndex);
        const inPlace = EntryDiff.longestIncreasingRun(baselineOrder);
        const matchedByCurrent = new Map<number, { baselineIndex: number; position: number }>();
        matched.forEach(([baselineIndex, currentIndex], position) => {
            matchedByCurrent.set(currentIndex, { baselineIndex, position });
        });

        // Walk the current list in order, so the changes come in the order the form shows them.
        currentItems.forEach((item, currentIndex) => {
            if (added.has(currentIndex)) {
                const indexes = { baseline: null, current: currentIndex };
                const values = { baseline: undefined, current: item };
                changes.list.push(itemChange("added", item, indexes, values));
                return;
            }
            const match = matchedByCurrent.get(currentIndex);
            if (!match) {
                return;
            }
            const { baselineIndex, position } = match;
            const baselineItem = baselineItems[baselineIndex];
            const itemPaths: IPaths = {
                baseline: `${paths.baseline}.${baselineIndex}`,
                current: `${paths.current}.${currentIndex}`
            };
            if (!inPlace.has(position)) {
                changes.baseline.set(itemPaths.baseline, "moved");
                changes.current.set(itemPaths.current, "moved");
                const indexes = { baseline: baselineIndex, current: currentIndex };
                const values = { baseline: baselineItem, current: item };
                changes.list.push(itemChange("moved", item, indexes, values));
            }
            const name = items.nameItem(item);
            const itemContext: IContext = {
                trail: [...trail, name.label],
                group,
                template: name.template
            };
            items.compareItem(changes, baselineItem, item, itemPaths, itemContext);
        });

        let removed = false;
        baselineItems.forEach((item, index) => {
            if (matchedBaseline.has(index)) {
                return;
            }
            changes.baseline.set(`${paths.baseline}.${index}`, "removed");
            const indexes = { baseline: index, current: null };
            const values = { baseline: item, current: undefined };
            changes.list.push(itemChange("removed", item, indexes, values));
            removed = true;
        });
        if (removed) {
            changes.current.set(paths.current, "removed");
        }
    }

    /**
     * Positions of the longest run of increasing numbers. Items at those positions kept their order;
     * the rest are the fewest items that have to have moved to get from one order to the other.
     */
    private static longestIncreasingRun(values: number[]): Set<number> {
        const lengths = values.map(() => 1);
        const previous = values.map(() => -1);
        let best = -1;

        for (let i = 0; i < values.length; i++) {
            for (let j = 0; j < i; j++) {
                if (values[j] < values[i] && lengths[j] + 1 > lengths[i]) {
                    lengths[i] = lengths[j] + 1;
                    previous[i] = j;
                }
            }
            if (best === -1 || lengths[i] > lengths[best]) {
                best = i;
            }
        }

        const positions = new Set<number>();
        for (let i = best; i !== -1; i = previous[i]) {
            positions.add(i);
        }
        return positions;
    }

    /** Items without an `_id` (data saved before items had one) are matched by their index. */
    private static itemKey(item: Values, index: number): string {
        const id = item["_id"];
        if (typeof id === "string" && id !== "") {
            return `id:${id}`;
        }
        return `index:${index}`;
    }

    /**
     * A reference is the same when it points at the same entry, whichever revision of it. A new
     * revision of the referenced entry is not a change to this one.
     */
    private static normalizeRefs(value: unknown): unknown {
        if (EntryDiff.isEmpty(value)) {
            return null;
        }
        if (Array.isArray(value)) {
            return value.map(item => EntryDiff.normalizeRef(item));
        }
        return EntryDiff.normalizeRef(value);
    }

    private static normalizeRef(value: unknown): unknown {
        if (!value || typeof value !== "object") {
            return value;
        }
        const ref = value as { modelId?: string; id?: string; entryId?: string };
        let entryId = ref.entryId;
        if (!entryId && ref.id) {
            entryId = parseIdentifier(ref.id).id;
        }
        return { modelId: ref.modelId, entryId };
    }

    private static isSameValue(baseline: unknown, current: unknown): boolean {
        if (EntryDiff.isEmpty(baseline) && EntryDiff.isEmpty(current)) {
            return true;
        }
        return isEqual(baseline, current);
    }

    /** A cleared field can be stored as `null`, `undefined`, `""` or `[]`. They all mean "no value". */
    static isEmpty(value: unknown): boolean {
        if (value === null || value === undefined || value === "") {
            return true;
        }
        return Array.isArray(value) && value.length === 0;
    }

    private static markChanged(
        changes: IChanges,
        field: CmsModelField,
        paths: IPaths,
        context: IContext,
        baseline: unknown,
        current: unknown
    ): void {
        changes.baseline.set(paths.baseline, "changed");
        changes.current.set(paths.current, "changed");
        changes.list.push({
            id: `changed:${paths.current}`,
            kind: "changed",
            field,
            template: context.template,
            trail: context.trail,
            label: field.label,
            group: context.group,
            baselinePath: paths.baseline,
            currentPath: paths.current,
            baselineValue: baseline,
            currentValue: current,
            item: null
        });
    }

    private static childPrefix(paths: IPaths): IPaths {
        return { baseline: `${paths.baseline}.`, current: `${paths.current}.` };
    }

    private static asValues(value: unknown): Values {
        if (value && typeof value === "object" && !Array.isArray(value)) {
            return value as Values;
        }
        return {};
    }

    private static asList(value: unknown): Values[] {
        if (!Array.isArray(value)) {
            return [];
        }
        return value.map(item => EntryDiff.asValues(item));
    }
}
