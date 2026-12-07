import { Result } from "@webiny/feature/admin";
import type { PublishingOverridesRepository } from "~/review/publishingOverrides/repository/abstractions.js";

export interface FakePublishingOverridesRepository extends PublishingOverridesRepository.Interface {
    // What `canForcePublish` answers for every namespace.
    allowed: boolean;
}

/*
 * A repository whose `load` resolves at once and whose `canForcePublish` returns the settable
 * `allowed` flag, false by default.
 */
export const createFakePublishingOverridesRepository = (): FakePublishingOverridesRepository => {
    const fake: FakePublishingOverridesRepository = {
        allowed: false,
        load: () => Promise.resolve(Result.ok()),
        reset: () => undefined,
        canForcePublish: () => fake.allowed
    };
    return fake;
};
