import { createFeature } from "@webiny/feature/admin";
import { TrashBinPresenter as Abstraction } from "./abstractions.js";
import { TrashBinPresenter } from "./TrashBinPresenter.js";
import { TrashBinUseCasesFeature } from "~/features/trashBin/feature.js";

export const TrashBinFeature = createFeature({
    name: "TrashBin",
    register(container) {
        TrashBinUseCasesFeature.register(container);
        container.register(TrashBinPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
