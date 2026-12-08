import { createFeature } from "@webiny/feature/admin";
import { BulkDeleteFilesPresenter as BulkDeleteAbstraction } from "./abstractions.js";
import { BulkMoveFilesPresenter as BulkMoveAbstraction } from "./abstractions.js";
import { BulkDeleteFilesPresenter } from "./BulkDeleteFilesPresenter.js";
import { BulkMoveFilesPresenter } from "./BulkMoveFilesPresenter.js";

export const BulkDeleteFilesFeature = createFeature({
    name: "FileManager/BulkDeleteFiles",
    register(container) {
        container.register(BulkDeleteFilesPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(BulkDeleteAbstraction) };
    }
});

export const BulkMoveFilesFeature = createFeature({
    name: "FileManager/BulkMoveFiles",
    register(container) {
        container.register(BulkMoveFilesPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(BulkMoveAbstraction) };
    }
});
