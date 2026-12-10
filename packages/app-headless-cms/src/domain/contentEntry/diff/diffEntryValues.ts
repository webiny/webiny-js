import isEqual from "lodash/isEqual.js";
import type { CmsDynamicZoneTemplate, CmsModelField } from "~/types.js";

/**
 * - `changed`: the value is different. On a list it also means an item was removed from it.
 * - `added`: a list item that is only in the current values.
 * - `removed`: a list item that is only in the baseline values.
 * - `moved`: a list item that is in both, at a different place in the list.
 */
export type EntryDiffKind = "changed" | "added" | "removed" | "moved";

export interface IEntryDiff {
    /** Changed paths in the current values. A path is the form field's `scopedName`. */
    current: Map<string, EntryDiffKind>;
    /** Changed paths in the baseline values, in the same format. */
    baseline: Map<string, EntryDiffKind>;
    hasChanges: boolean;
}

type Values = Record<string, unknown>;

const TEMPLATE_ID = "_templateId";

/**
 * Compares the values of two revisions of an entry, field by field, following the model. Only
 * field values are compared: meta data is not in `values`, and values of fields the model no
 * longer has are ignored.
 *
 * List items of object and dynamic zone fields are matched by their `_id`, so an item that was
 * added, removed or moved is marked on its own, and the fields inside a matched item are compared
 * one by one. Every other field is compared as a whole.
 */
export function diffEntryValues(
    fields: CmsModelField[],
    baseline: Values | null | undefined,
    current: Values | null | undefined
): IEntryDiff {
    const diff: IEntryDiff = { current: new Map(), baseline: new Map(), hasChanges: false };
    diffFields(diff, fields, baseline ?? {}, current ?? {}, "", "");
    diff.hasChanges = diff.current.size > 0 || diff.baseline.size > 0;
    return diff;
}

function diffFields(
    diff: IEntryDiff,
    fields: CmsModelField[],
    baseline: Values,
    current: Values,
    baselinePrefix: string,
    currentPrefix: string
): void {
    for (const field of fields) {
        diffField(
            diff,
            field,
            baseline[field.fieldId],
            current[field.fieldId],
            `${baselinePrefix}${field.fieldId}`,
            `${currentPrefix}${field.fieldId}`
        );
    }
}

function diffField(
    diff: IEntryDiff,
    field: CmsModelField,
    baseline: unknown,
    current: unknown,
    baselinePath: string,
    currentPath: string
): void {
    if (field.type === "object" && field.settings?.fields?.length) {
        const childFields = field.settings.fields;
        if (field.list) {
            diffList(diff, baseline, current, baselinePath, currentPath, (b, c, bPath, cPath) => {
                diffFields(diff, childFields, b, c, `${bPath}.`, `${cPath}.`);
            });
            return;
        }
        diffFields(
            diff,
            childFields,
            asValues(baseline),
            asValues(current),
            `${baselinePath}.`,
            `${currentPath}.`
        );
        return;
    }

    if (field.type === "dynamicZone") {
        const templates = field.settings?.templates ?? [];
        const diffItem = (b: Values, c: Values, bPath: string, cPath: string) => {
            diffTemplated(diff, templates, b, c, bPath, cPath);
        };
        if (field.list) {
            diffList(diff, baseline, current, baselinePath, currentPath, diffItem);
            return;
        }
        if (isEmpty(baseline) && isEmpty(current)) {
            return;
        }
        diffItem(asValues(baseline), asValues(current), baselinePath, currentPath);
        return;
    }

    if (field.type === "ref") {
        if (!isEqual(normalizeRefs(baseline), normalizeRefs(current))) {
            markChanged(diff, baselinePath, currentPath);
        }
        return;
    }

    if (!isSameValue(baseline, current)) {
        markChanged(diff, baselinePath, currentPath);
    }
}

/** A dynamic zone value: a different template is a different value; the same one compares its fields. */
function diffTemplated(
    diff: IEntryDiff,
    templates: CmsDynamicZoneTemplate[],
    baseline: Values,
    current: Values,
    baselinePath: string,
    currentPath: string
): void {
    const templateId = current[TEMPLATE_ID];
    if (baseline[TEMPLATE_ID] !== templateId) {
        markChanged(diff, baselinePath, currentPath);
        return;
    }
    const template = templates.find(t => t.id === templateId);
    if (!template) {
        if (!isEqual(baseline, current)) {
            markChanged(diff, baselinePath, currentPath);
        }
        return;
    }
    diffFields(
        diff,
        template.fields ?? [],
        baseline,
        current,
        `${baselinePath}.`,
        `${currentPath}.`
    );
}

type ItemDiffer = (
    baseline: Values,
    current: Values,
    baselinePath: string,
    currentPath: string
) => void;

function diffList(
    diff: IEntryDiff,
    baseline: unknown,
    current: unknown,
    baselinePath: string,
    currentPath: string,
    diffItem: ItemDiffer
): void {
    const baselineItems = asList(baseline);
    const currentItems = asList(current);

    const baselineIndexByKey = new Map<string, number>();
    baselineItems.forEach((item, index) => baselineIndexByKey.set(itemKey(item, index), index));

    // Pairs of [baseline index, current index], in current order.
    const matched: [number, number][] = [];
    const matchedBaseline = new Set<number>();

    currentItems.forEach((item, index) => {
        const baselineIndex = baselineIndexByKey.get(itemKey(item, index));
        if (baselineIndex === undefined || matchedBaseline.has(baselineIndex)) {
            diff.current.set(`${currentPath}.${index}`, "added");
            return;
        }
        matchedBaseline.add(baselineIndex);
        matched.push([baselineIndex, index]);
    });

    let removed = false;
    baselineItems.forEach((_, index) => {
        if (!matchedBaseline.has(index)) {
            diff.baseline.set(`${baselinePath}.${index}`, "removed");
            removed = true;
        }
    });
    if (removed) {
        // The removed item is not in the current values, so the list itself carries the mark.
        diff.current.set(currentPath, "changed");
    }

    const inPlace = longestIncreasingRun(matched.map(([baselineIndex]) => baselineIndex));
    matched.forEach(([baselineIndex, currentIndex], position) => {
        const bPath = `${baselinePath}.${baselineIndex}`;
        const cPath = `${currentPath}.${currentIndex}`;
        if (!inPlace.has(position)) {
            diff.baseline.set(bPath, "moved");
            diff.current.set(cPath, "moved");
        }
        diffItem(baselineItems[baselineIndex], currentItems[currentIndex], bPath, cPath);
    });
}

/**
 * Positions of the longest run of increasing numbers. Items at those positions kept their order;
 * the rest are the fewest items that have to have moved to get from one order to the other.
 */
function longestIncreasingRun(values: number[]): Set<number> {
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
function itemKey(item: Values, index: number): string {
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
function normalizeRefs(value: unknown): unknown {
    if (isEmpty(value)) {
        return null;
    }
    if (Array.isArray(value)) {
        return value.map(normalizeRef);
    }
    return normalizeRef(value);
}

function normalizeRef(value: unknown): unknown {
    if (!value || typeof value !== "object") {
        return value;
    }
    const ref = value as { modelId?: string; id?: string; entryId?: string };
    const entryId = ref.entryId || ref.id?.split("#")[0];
    return { modelId: ref.modelId, entryId };
}

function isSameValue(baseline: unknown, current: unknown): boolean {
    if (isEmpty(baseline) && isEmpty(current)) {
        return true;
    }
    return isEqual(baseline, current);
}

/** A cleared field can be stored as `null`, `undefined`, `""` or `[]`. They all mean "no value". */
function isEmpty(value: unknown): boolean {
    if (value === null || value === undefined || value === "") {
        return true;
    }
    return Array.isArray(value) && value.length === 0;
}

function markChanged(diff: IEntryDiff, baselinePath: string, currentPath: string): void {
    diff.baseline.set(baselinePath, "changed");
    diff.current.set(currentPath, "changed");
}

function asValues(value: unknown): Values {
    if (value && typeof value === "object" && !Array.isArray(value)) {
        return value as Values;
    }
    return {};
}

function asList(value: unknown): Values[] {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.map(asValues);
}
