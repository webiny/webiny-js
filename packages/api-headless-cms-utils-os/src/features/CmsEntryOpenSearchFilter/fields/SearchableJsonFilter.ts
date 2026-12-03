import { CmsEntryOpenSearchFilter } from "../abstractions/CmsEntryOpenSearchFilter.js";
import { CmsEntryOpenSearchOperatorList } from "~/features/CmsEntryOpenSearchOperatorList/index.js";

type ILeafEntry = [string, any];

interface ILeaf {
    path: string;
    operator: string;
    value: any;
}

const isPlainObject = (value: unknown): value is Record<string, any> => {
    return !!value && typeof value === "object" && !Array.isArray(value);
};

/**
 * Flattens nested objects into [dotted path, value] pairs, the same way the storage layer does.
 * Pairs go into an array, so user keys never become keys of a plain object.
 */
const dotFlatten = (obj: Record<string, any>, prefix = ""): ILeafEntry[] => {
    const entries: ILeafEntry[] = [];
    for (const [key, val] of Object.entries(obj)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (isPlainObject(val)) {
            entries.push(...dotFlatten(val, path));
        } else {
            entries.push([path, val]);
        }
    }
    return entries;
};

/**
 * Operators on keys inside searchable JSON are written on the inner key (`title_contains`).
 * The operator is the longest registered operator name the key ends with after a `_`
 * (so `_not_contains` wins over `_contains`). A key without such an ending is an equality path.
 *
 * Negated operators OpenSearch does not register (for example `not_gte`) are not matched as a
 * whole: `age_not_gte` matches `gte` and becomes a range query on path `age_not`, which matches
 * nothing. It does not throw.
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
        for (const [key, leaf] of dotFlatten(value)) {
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
