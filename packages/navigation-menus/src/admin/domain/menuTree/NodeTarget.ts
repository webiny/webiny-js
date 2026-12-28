import { compareStructural } from "mobx";

export interface NodeTargetInput {
    type: string;
    data: Record<string, unknown>;
}

export class NodeTarget {
    static equals(a: NodeTargetInput, b: NodeTargetInput): boolean {
        if (a.type !== b.type) {
            return false;
        }
        if (a.data === b.data) {
            return true;
        }
        const dataA = NodeTarget.withoutUndefined(a.data);
        const dataB = NodeTarget.withoutUndefined(b.data);
        return compareStructural(dataA, dataB);
    }

    private static withoutUndefined(value: unknown): unknown {
        if (Array.isArray(value)) {
            return value.map(item => NodeTarget.withoutUndefined(item));
        }
        if (typeof value !== "object" || value === null) {
            return value;
        }
        const result: Record<string, unknown> = {};
        for (const [key, item] of Object.entries(value)) {
            if (item !== undefined) {
                result[key] = NodeTarget.withoutUndefined(item);
            }
        }
        return result;
    }
}
