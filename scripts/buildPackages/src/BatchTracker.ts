import type { BuildReporter } from "./reporter";

interface Batch {
    batch: number;
    totalBatches: number;
    packages: string[];
    startedAt: number;
    succeeded: number;
    failed: number;
}

/**
 * Reports batch events for a build that does not run batch by batch. A batch starts with its
 * first package and ends with its last one, so batches overlap.
 */
export class BatchTracker {
    private readonly batches: Batch[];

    constructor(
        batches: string[][],
        private readonly reporter: BuildReporter
    ) {
        this.batches = batches.map((packages, index) => ({
            batch: index + 1,
            totalBatches: batches.length,
            packages,
            startedAt: 0,
            succeeded: 0,
            failed: 0
        }));
    }

    getBatchNumber(name: string): number {
        return this.getBatch(name).batch;
    }

    packageStarted(name: string) {
        const batch = this.getBatch(name);
        if (batch.startedAt) {
            return;
        }

        batch.startedAt = Date.now();
        this.reporter.batchStart(this.getInfo(batch));
    }

    packageSettled(name: string, success: boolean) {
        const batch = this.getBatch(name);
        if (success) {
            batch.succeeded++;
        } else {
            batch.failed++;
        }

        if (batch.succeeded + batch.failed === batch.packages.length) {
            this.reportEnd(batch);
        }
    }

    /** Every `batch:start` gets a `batch:end`, also when a part of the batch never ran. */
    packagesSkipped(names: string[]) {
        const skipped = new Set(names);

        for (const batch of this.batches) {
            const packages = batch.packages.filter(name => skipped.has(name));
            if (!packages.length) {
                continue;
            }

            this.reporter.batchSkipped({ ...this.getInfo(batch), packages });

            if (batch.startedAt) {
                this.reportEnd(batch);
            }
        }
    }

    private reportEnd(batch: Batch) {
        this.reporter.batchEnd({
            ...this.getInfo(batch),
            succeeded: batch.succeeded,
            failed: batch.failed,
            duration: Date.now() - batch.startedAt
        });
    }

    private getInfo({ batch, totalBatches, packages }: Batch) {
        return { batch, totalBatches, packages };
    }

    private getBatch(name: string): Batch {
        return this.batches.find(batch => batch.packages.includes(name))!;
    }
}
