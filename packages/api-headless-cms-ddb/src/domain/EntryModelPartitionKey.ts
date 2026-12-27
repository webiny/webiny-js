import { EntryPartitionKey } from "~/domain/EntryPartitionKey.js";

/*
 * The partition of a model's entries in the `GSI1` index: `T#<tenant>#CMS#CME#M#<model id>#<type>`.
 * There's one for each kind of item: all revisions, the latest ones and the published ones.
 */
export class EntryModelPartitionKey {
    private constructor(
        private readonly tenant: string,
        private readonly modelId: string,
        private readonly type: "A" | "L" | "P"
    ) {}

    static revisions(tenant: string, modelId: string): EntryModelPartitionKey {
        return new EntryModelPartitionKey(tenant, modelId, "A");
    }

    static latest(tenant: string, modelId: string): EntryModelPartitionKey {
        return new EntryModelPartitionKey(tenant, modelId, "L");
    }

    static published(tenant: string, modelId: string): EntryModelPartitionKey {
        return new EntryModelPartitionKey(tenant, modelId, "P");
    }

    toString(): string {
        return `${EntryPartitionKey.baseOf(this.tenant)}#M#${this.modelId}#${this.type}`;
    }
}
