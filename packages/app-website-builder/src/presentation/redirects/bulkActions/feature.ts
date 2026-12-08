import { createFeature } from "@webiny/feature/admin";
import { BulkDeleteRedirectsPresenter as BulkDeleteAbstraction } from "./abstractions.js";
import { BulkMoveRedirectsPresenter as BulkMoveAbstraction } from "./abstractions.js";
import { BulkDeleteRedirectsPresenter } from "./BulkDeleteRedirectsPresenter.js";
import { BulkMoveRedirectsPresenter } from "./BulkMoveRedirectsPresenter.js";

export const BulkDeleteRedirectsFeature = createFeature({
    name: "WbRedirects/BulkDelete",
    register(container) {
        container.register(BulkDeleteRedirectsPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(BulkDeleteAbstraction) };
    }
});

export const BulkMoveRedirectsFeature = createFeature({
    name: "WbRedirects/BulkMove",
    register(container) {
        container.register(BulkMoveRedirectsPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(BulkMoveAbstraction) };
    }
});
