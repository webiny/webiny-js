import type { IFieldVM } from "@webiny/app-admin";
import type { LayoutNodeVM } from "@webiny/app-admin";
import type { IObjectFieldVM } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IObjectFieldItemVM } from "@webiny/app-admin/features/formModel/abstractions.js";

/** The same thing on both sides of compare mode. `null` on the side it is not on. */
export interface IPair<T> {
    key: string;
    baseline: T | null;
    current: T | null;
}

/**
 * Pairs two lists by key, in the order of `current`. A thing only in `baseline` goes after the
 * thing it followed there, so a removed item shows where it was.
 */
export const pairBy = <T>(baseline: T[], current: T[], key: (item: T) => string): IPair<T>[] => {
    const baselineByKey = new Map(baseline.map(item => [key(item), item]));
    const currentKeys = new Set(current.map(key));
    const pairs: IPair<T>[] = current.map(item => ({
        key: key(item),
        baseline: baselineByKey.get(key(item)) ?? null,
        current: item
    }));

    let anchor = -1;
    for (const item of baseline) {
        const itemKey = key(item);
        if (currentKeys.has(itemKey)) {
            anchor = pairs.findIndex(pair => pair.key === itemKey);
            continue;
        }
        anchor++;
        pairs.splice(anchor, 0, { key: itemKey, baseline: item, current: null });
    }
    return pairs;
};

/** The fields of a layout, in order. The fields inside tabs are listed as well. */
export const layoutFields = (layout: LayoutNodeVM[]): IFieldVM[] => {
    const fields: IFieldVM[] = [];
    for (const node of layout) {
        if (node.type === "row") {
            fields.push(...node.fields);
        } else if (node.type === "tabs") {
            for (const tab of node.tabs) {
                fields.push(...layoutFields(tab.layout));
            }
        }
    }
    return fields;
};

/** Pairs the fields of two layouts by field name. */
export const pairFields = (
    baseline: LayoutNodeVM[] | null,
    current: LayoutNodeVM[] | null
): IPair<IFieldVM>[] => {
    return pairBy(layoutFields(baseline ?? []), layoutFields(current ?? []), field => field.name);
};

export const isObjectField = (field: IFieldVM | null): field is IObjectFieldVM => {
    return field?.type === "object";
};

/** An item of a list of objects, with its index in the list. */
export interface IListItem {
    item: IObjectFieldItemVM;
    index: number;
}

const itemKey = (field: IObjectFieldVM, index: number): string => {
    const values = Array.isArray(field.value) ? field.value : [];
    const id = (values[index] as Record<string, unknown> | undefined)?._id;
    return typeof id === "string" && id ? id : `index:${index}`;
};

/** Pairs the items of a list on both sides by their `_id`. */
export const pairItems = (
    baseline: IObjectFieldVM | null,
    current: IObjectFieldVM | null
): IPair<IListItem>[] => {
    const keyed = (field: IObjectFieldVM | null) => {
        return (field?.items ?? []).map((item, index) => ({
            entry: { item, index },
            key: itemKey(field as IObjectFieldVM, index)
        }));
    };
    const pairs = pairBy(keyed(baseline), keyed(current), entry => entry.key);
    return pairs.map(pair => ({
        key: pair.key,
        baseline: pair.baseline?.entry ?? null,
        current: pair.current?.entry ?? null
    }));
};
