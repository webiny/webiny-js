import { DomainEvent } from "@webiny/api-core/features/eventPublisher/index.js";
import { ExperimentBeforeCreateEventHandler } from "./abstractions/ExperimentBeforeCreateEventHandler.js";
import { type ExperimentBeforeCreatePayload } from "./abstractions/ExperimentBeforeCreateEventHandler.js";
import { ExperimentAfterCreateEventHandler } from "./abstractions/ExperimentAfterCreateEventHandler.js";
import { type ExperimentAfterCreatePayload } from "./abstractions/ExperimentAfterCreateEventHandler.js";

export class ExperimentBeforeCreateEvent extends DomainEvent<ExperimentBeforeCreatePayload> {
    eventType = "experiment.beforeCreate" as const;

    getHandlerAbstraction() {
        return ExperimentBeforeCreateEventHandler;
    }
}

export class ExperimentAfterCreateEvent extends DomainEvent<ExperimentAfterCreatePayload> {
    eventType = "experiment.afterCreate" as const;

    getHandlerAbstraction() {
        return ExperimentAfterCreateEventHandler;
    }
}
