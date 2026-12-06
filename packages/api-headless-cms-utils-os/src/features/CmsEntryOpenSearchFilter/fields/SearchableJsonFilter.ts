import WebinyError from "@webiny/error";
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
 * A `<path>_not_<op>` key whose `not_<op>` is not registered (for example `age_not_gte`) is
 * treated as that missing operator, so it throws like any other missing operator instead of
 * matching nothing.
 */
class SearchableJsonFilterImpl implements CmsEntryOpenSearchFilter.Interface {
    public readonly fieldType = "searchable-json";

    private operatorNames: string[] | undefined;

    public constructor(private readonly operatorList: CmsEntryOpenSearchOperatorList.Interface) {}

    private getOperatorNames(): string[] {
        if (!this.operatorNames) {
            this.operatorNames = Object.keys(this.operatorList.getAll()).sort(
                (a, b) => b.length - a.length
            );
        }
        return this.operatorNames;
    }

    public exec(params: CmsEntryOpenSearchFilter.ExecParams): void {
        const { applyFiltering, operator, value, field } = params;

        if (!field.searchable) {
            const identifier = [...field.parents.map(p => p.fieldId), field.field.fieldId].join(
                "."
            );
            throw new WebinyError(`Field "${identifier}" is not searchable.`);
        }

        if (operator !== "eq" || !isPlainObject(value)) {
            applyFiltering(params);
            return;
        }

        const operatorNames = this.getOperatorNames();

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
            const path = key.slice(0, key.length - suffix.length - 1);
            // `not_<suffix>` is not registered (else it would have matched): applyFiltering throws.
            const isUnregisteredNot = path.endsWith("_not") && path.length > "_not".length;
            leaves.push({
                path: isUnregisteredNot ? path.slice(0, -"_not".length) : path,
                operator: isUnregisteredNot ? `not_${suffix}` : suffix,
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
