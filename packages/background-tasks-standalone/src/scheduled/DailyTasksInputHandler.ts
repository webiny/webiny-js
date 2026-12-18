import { createAbstraction } from "@webiny/feature/api";
import type { InputHandler } from "@webiny/api-kernel-core";
import type { IDailyTasksEvent } from "./DailyTasksInputType.js";

export interface IDailyTasksInputHandler extends InputHandler.Interface<IDailyTasksEvent, void> {}

export const DailyTasksInputHandler = createAbstraction<IDailyTasksInputHandler>(
    "BackgroundTasks/DailyTasksInputHandler"
);

export namespace DailyTasksInputHandler {
    export type Interface = IDailyTasksInputHandler;
}
