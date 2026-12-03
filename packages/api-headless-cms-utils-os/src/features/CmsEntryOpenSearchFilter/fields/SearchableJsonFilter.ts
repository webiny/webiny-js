import { CmsEntryOpenSearchFilter } from "../abstractions/CmsEntryOpenSearchFilter.js";
import { CmsEntryOpenSearchOperatorList } from "~/features/CmsEntryOpenSearchOperatorList/index.js";

interface ILeaf {
    path: string;
    operator: string;
    value: any;
}

const isPlainObject = (value: unknown): value is Record<string, any> => {
    return !!value && typeof value === "object" && !Array.isArray(value);
};

/**
 * Flattens nested objects into dotted keys, the same way the storage layer does.
 */
const dotFlatten = (obj: Record<string, any>, prefix = ""): Record<string, any> => {
    return Object.entries(obj).reduce<Record<string, any>>((acc, [key, val]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        if (isPlainObject(val)) {
            Object.assign(acc, dotFlatten(val, path));
        } else {
            acc[path] = val;
        }
        return acc;
    }, {});
};

/**
 * Operators on keys inside searchable JSON are written on the inner key (`title_contains`).
 * The operator is the longest registered operator name the key ends with after a `_`
 * (so `_not_contains` wins over `_contains`). A key without such an ending is an equality path.
 *
 * Negated operators OpenSearch does not register (for example `not_gte`) are not split off;
 * they stay part of the path, as before.
 */
class SearchableJsonFilterImpl implements CmsEntryOpenSearchFilter.Interface {
    public readonly fieldType = "searchable-json";

    public constructor(private readonly operatorList: CmsEntryOpenSearchOperatorList.Interface) {}

    public exec(params: CmsEntryOpenSearchFilter.ExecParams): void {
        const { applyFiltering, operator, value } = params;

        if (operator !== "eq" || !isPlainObject(value)) {
            applyFiltering(params);
            return;
        }

        const operatorNames = Object.keys(this.operatorList.getAll()).sort(
            (a, b) => b.length - a.length
        );

        const leaves: ILeaf[] = [];
        const flat = dotFlatten(value);
        for (const key in flat) {
            const leaf = flat[key];
            if (leaf === undefined) {
                continue;
            }
            const suffix = operatorNames.find(name => key.endsWith(`_${name}`));
            if (!suffix || key.length === suffix.length + 1) {
                leaves.push({ path: key, operator: "eq", value: leaf });
                continue;
            }
            leaves.push({
                path: key.slice(0, key.length - suffix.length - 1),
                operator: suffix,
                value: leaf
            });
        }

        if (leaves.length === 0) {
            applyFiltering(params);
            return;
        }

        for (const leaf of leaves) {
            applyFiltering({
                ...params,
                operator: leaf.operator,
                value: { [leaf.path]: leaf.value }
            });
        }
    }
}

export const SearchableJsonFilter = CmsEntryOpenSearchFilter.createImplementation({
    implementation: SearchableJsonFilterImpl,
    dependencies: [CmsEntryOpenSearchOperatorList]
});
