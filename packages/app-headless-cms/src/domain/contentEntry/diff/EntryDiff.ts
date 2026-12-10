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

type Values = Record<string, unknown>;

interface IChanges {
    current: Map<string, EntryDiffKind>;
    baseline: Map<string, EntryDiffKind>;
}

interface IPaths {
    baseline: string;
    current: string;
}

type ItemComparer = (changes: IChanges, baseline: Values, current: Values, paths: IPaths) => void;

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
        public readonly baseline: ReadonlyMap<string, EntryDiffKind>
    ) {}

    static compare(
        fields: CmsModelField[],
        baseline: Values | null | undefined,
        current: Values | null | undefined
    ): EntryDiff {
        const changes: IChanges = { current: new Map(), baseline: new Map() };
        const paths: IPaths = { baseline: "", current: "" };
        EntryDiff.compareFields(changes, fields, baseline ?? {}, current ?? {}, paths);
        return new EntryDiff(changes.current, changes.baseline);
    }

    get hasChanges(): boolean {
        return this.current.size > 0 || this.baseline.size > 0;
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

    private static compareFields(
        changes: IChanges,
        fields: CmsModelField[],
        baseline: Values,
        current: Values,
        prefix: IPaths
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
                paths
            );
        }
    }

    private static compareField(
        changes: IChanges,
        field: CmsModelField,
        baseline: unknown,
        current: unknown,
        paths: IPaths
    ): void {
        const childFields = field.settings?.fields ?? [];
        if (field.type === "object" && childFields.length > 0) {
            const compareItem: ItemComparer = (itemChanges, b, c, itemPaths) => {
                const childPrefix = EntryDiff.childPrefix(itemPaths);
                EntryDiff.compareFields(itemChanges, childFields, b, c, childPrefix);
            };
            if (field.list) {
                EntryDiff.compareList(changes, baseline, current, paths, compareItem);
                return;
            }
            const baselineValues = EntryDiff.asValues(baseline);
            const currentValues = EntryDiff.asValues(current);
            compareItem(changes, baselineValues, currentValues, paths);
            return;
        }

        if (field.type === "dynamicZone") {
            const templates = field.settings?.templates ?? [];
            const compareItem: ItemComparer = (itemChanges, b, c, itemPaths) => {
                EntryDiff.compareTemplated(itemChanges, templates, b, c, itemPaths);
            };
            if (field.list) {
                EntryDiff.compareList(changes, baseline, current, paths, compareItem);
                return;
            }
            if (EntryDiff.isEmpty(baseline) && EntryDiff.isEmpty(current)) {
                return;
            }
            const baselineValues = EntryDiff.asValues(baseline);
            const currentValues = EntryDiff.asValues(current);
            compareItem(changes, baselineValues, currentValues, paths);
            return;
        }

        if (field.type === "ref") {
            const baselineRefs = EntryDiff.normalizeRefs(baseline);
            const currentRefs = EntryDiff.normalizeRefs(current);
            if (!isEqual(baselineRefs, currentRefs)) {
                EntryDiff.markChanged(changes, paths);
            }
            return;
        }

        if (!EntryDiff.isSameValue(baseline, current)) {
            EntryDiff.markChanged(changes, paths);
        }
    }

    /** A dynamic zone value: another template is another value; the same one compares its fields. */
    private static compareTemplated(
        changes: IChanges,
        templates: CmsDynamicZoneTemplate[],
        baseline: Values,
        current: Values,
        paths: IPaths
    ): void {
        const templateId = current[TEMPLATE_ID];
        if (baseline[TEMPLATE_ID] !== templateId) {
            EntryDiff.markChanged(changes, paths);
            return;
        }
        const template = templates.find(t => t.id === templateId);
        if (!template) {
            if (!isEqual(baseline, current)) {
                EntryDiff.markChanged(changes, paths);
            }
            return;
        }
        const childPrefix = EntryDiff.childPrefix(paths);
        EntryDiff.compareFields(changes, template.fields ?? [], baseline, current, childPrefix);
    }

    private static compareList(
        changes: IChanges,
        baseline: unknown,
        current: unknown,
        paths: IPaths,
        compareItem: ItemComparer
    ): void {
        const baselineItems = EntryDiff.asList(baseline);
        const currentItems = EntryDiff.asList(current);

        const baselineIndexByKey = new Map<string, number>();
        baselineItems.forEach((item, index) => {
            const key = EntryDiff.itemKey(item, index);
            baselineIndexByKey.set(key, index);
        });

        // Pairs of [baseline index, current index], in current order.
        const matched: [number, number][] = [];
        const matchedBaseline = new Set<number>();

        currentItems.forEach((item, index) => {
            const key = EntryDiff.itemKey(item, index);
            const baselineIndex = baselineIndexByKey.get(key);
            if (baselineIndex === undefined || matchedBaseline.has(baselineIndex)) {
                changes.current.set(`${paths.current}.${index}`, "added");
                return;
            }
            matchedBaseline.add(baselineIndex);
            matched.push([baselineIndex, index]);
        });

        let removed = false;
        baselineItems.forEach((_, index) => {
            if (!matchedBaseline.has(index)) {
                changes.baseline.set(`${paths.baseline}.${index}`, "removed");
                removed = true;
            }
        });
        if (removed) {
            changes.current.set(paths.current, "removed");
        }

        const baselineOrder = matched.map(([baselineIndex]) => baselineIndex);
        const inPlace = EntryDiff.longestIncreasingRun(baselineOrder);
        matched.forEach(([baselineIndex, currentIndex], position) => {
            const itemPaths: IPaths = {
                baseline: `${paths.baseline}.${baselineIndex}`,
                current: `${paths.current}.${currentIndex}`
            };
            if (!inPlace.has(position)) {
                changes.baseline.set(itemPaths.baseline, "moved");
                changes.current.set(itemPaths.current, "moved");
            }
            compareItem(
                changes,
                baselineItems[baselineIndex],
                currentItems[currentIndex],
                itemPaths
            );
        });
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
    private static isEmpty(value: unknown): boolean {
        if (value === null || value === undefined || value === "") {
            return true;
        }
        return Array.isArray(value) && value.length === 0;
    }

    private static markChanged(changes: IChanges, paths: IPaths): void {
        changes.baseline.set(paths.baseline, "changed");
        changes.current.set(paths.current, "changed");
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
