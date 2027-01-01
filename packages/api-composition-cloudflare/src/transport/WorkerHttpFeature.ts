import { createFeature } from "@webiny/feature/api";
import { HttpFeature } from "@webiny/api-kernel-core";
import { WorkerHttpInputType } from "./WorkerHttpInputType.js";
import { WorkerHttpRouterHandler } from "./WorkerHttpRouterHandler.js";

export const WorkerHttpFeature = createFeature({
    name: "WorkerHttp",
    register(container) {
        container.register(WorkerHttpInputType);
        HttpFeature.register(container);
        container.register(WorkerHttpRouterHandler);
    }
});
