import type { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import type { CopyBackend } from "./CopyBackend.js";

type Args = Record<string, unknown>;

/* A stopped copy: it has a place to continue from. */
type StoppedCopy = TenantCopier.RunResult & { checkpoint: TenantCopier.Checkpoint };

/* Runs the copy probe's actions, and copies one tenant between the backend's two storages. */
export class CopyDriver {
    public constructor(
        private readonly backend: CopyBackend,
        private readonly tenant: string
    ) {}

    public async run(action: string, args: Args): Promise<any> {
        const query = `mutation Probe($action: String!, $args: JSON!) {
            copyProbe(action: $action, args: $args)
        }`;
        const data = await this.backend.graphql(query, { action, args });
        return data.copyProbe;
    }

    public copy(args: Args = {}): Promise<TenantCopier.RunResult> {
        const { source, target } = this.backend;
        return this.run("copy", { tenant: this.tenant, source, target, ...args });
    }

    /* As a task on Lambda does it: every call continues from the JSON the last one returned. */
    public async copyInManyCalls(batchSize: number, args: Args = {}) {
        let calls = 0;
        let from: TenantCopier.Checkpoint | undefined;
        for (;;) {
            const result = await this.copy({ ...args, batchSize, batches: 1, from });
            calls++;
            if (!result.checkpoint) {
                return { calls, stats: result.stats, report: result.report! };
            }
            from = result.checkpoint;
        }
    }

    public async copyUntil(
        isReached: (result: StoppedCopy) => boolean,
        args: Args = {}
    ): Promise<StoppedCopy> {
        let from: TenantCopier.Checkpoint | undefined;
        for (;;) {
            const result = await this.copy({ ...args, batches: 1, from });
            if (!result.checkpoint) {
                throw new Error("The copy finished before it got there.");
            }
            const stopped = result as StoppedCopy;
            if (isReached(stopped)) {
                return stopped;
            }
            from = stopped.checkpoint;
        }
    }
}
