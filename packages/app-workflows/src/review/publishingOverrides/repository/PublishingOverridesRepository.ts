import { PublishingOverridesGateway } from "../gateway/abstractions.js";
import type { PublishingOverride } from "../PublishingOverride.js";
import { matchesPublishingOverride } from "../matchesPublishingOverride.js";
import { PublishingOverridesRepository as RepositoryAbstraction } from "./abstractions.js";

class PublishingOverridesRepositoryImpl implements RepositoryAbstraction.Interface {
    private overrides: PublishingOverride[] = [];
    private loading: Promise<void> | null = null;
    private loaded = false;

    constructor(private gateway: PublishingOverridesGateway.Interface) {}

    load(): Promise<void> {
        if (this.loaded) {
            return Promise.resolve();
        }
        if (!this.loading) {
            this.loading = this.gateway.list().then(
                rows => {
                    this.overrides = rows;
                    this.loaded = true;
                    this.loading = null;
                },
                () => {
                    this.overrides = [];
                    this.loading = null;
                }
            );
        }
        return this.loading;
    }

    canForcePublish(namespace: string): boolean {
        return this.overrides.some(override => matchesPublishingOverride(override, namespace));
    }
}

export const PublishingOverridesRepository = RepositoryAbstraction.createImplementation({
    implementation: PublishingOverridesRepositoryImpl,
    dependencies: [PublishingOverridesGateway]
});
