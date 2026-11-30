import { PublishingOverridesGateway } from "../gateway/abstractions.js";
import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import { matchesPublishingOverride } from "../matchesPublishingOverride.js";
import { PublishingOverridesRepository as RepositoryAbstraction } from "./abstractions.js";

class PublishingOverridesRepositoryImpl implements RepositoryAbstraction.Interface {
    private overrides: WorkflowPublishingOverride[] = [];
    private loading: Promise<void> | null = null;
    private loaded = false;
    private generation = 0;

    constructor(private gateway: PublishingOverridesGateway.Interface) {}

    load(): Promise<void> {
        if (this.loaded) {
            return Promise.resolve();
        }
        if (!this.loading) {
            const generation = this.generation;
            // A load that started before a reset is stale: it must not mark the rows as loaded.
            this.loading = this.gateway.list().then(
                rows => {
                    if (generation !== this.generation) {
                        return;
                    }
                    this.overrides = rows;
                    this.loaded = true;
                    this.loading = null;
                },
                () => {
                    if (generation !== this.generation) {
                        return;
                    }
                    this.overrides = [];
                    this.loading = null;
                }
            );
        }
        return this.loading;
    }

    reset(): void {
        this.generation++;
        this.loaded = false;
        this.loading = null;
    }

    canForcePublish(namespace: string): boolean {
        return this.overrides.some(override => matchesPublishingOverride(override, namespace));
    }
}

export const PublishingOverridesRepository = RepositoryAbstraction.createImplementation({
    implementation: PublishingOverridesRepositoryImpl,
    dependencies: [PublishingOverridesGateway]
});
