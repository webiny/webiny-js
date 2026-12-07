import { makeAutoObservable, runInAction } from "mobx";
import type { Result } from "./Worker.js";

export interface BulkActionViewModel {
    processing: boolean;
    results: Result[];
}

/**
 * The observable state of a bulk action presenter: whether a run is in progress, and the results
 * of the last run, one per item, for the results dialog.
 *
 * The presenter calls its bulk use case inside `run` and maps the use case's `items` to results.
 * Each `run` replaces the results of the one before.
 *
 * ```ts
 * class BulkPublishPresenterImpl {
 *     private state = new BulkActionState();
 *
 *     get vm() { return this.state.vm; }
 *
 *     async execute(pages: Page[]) {
 *         await this.state.run(async () => {
 *             const result = await this.bulkPublish.execute({ ids: pages.map(p => p.id) });
 *             return toResults(pages, result);
 *         });
 *     }
 * }
 * ```
 */
export class BulkActionState {
    private processing = false;
    private results: Result[] = [];

    constructor() {
        makeAutoObservable(this);
    }

    get vm(): BulkActionViewModel {
        return {
            processing: this.processing,
            results: this.results
        };
    }

    async run(fn: () => Promise<Result[]>): Promise<void> {
        this.processing = true;
        this.results = [];

        try {
            const results = await fn();
            runInAction(() => {
                this.results = results;
            });
        } finally {
            runInAction(() => {
                this.processing = false;
            });
        }
    }
}
