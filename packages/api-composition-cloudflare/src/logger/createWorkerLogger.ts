import { createLogger } from "@webiny/api-composition-core";
import type { Logger } from "@webiny/api-core/features/logger/index.js";
import { ConsoleLogDestination } from "./ConsoleLogDestination.js";

export function createWorkerLogger(): Logger.Interface {
    const destination = new ConsoleLogDestination();
    return createLogger(destination);
}
