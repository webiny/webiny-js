import { AiSdkToolDefinition } from "webiny/api";
import {
    StoreHoursToolHandler,
    storeHoursInputSchema,
    type StoreHoursInput
} from "./StoreHoursToolHandler.js";

// A project's own tool: no `availableIn`, so the Admin assistant and MCP clients both get it.
class StoreHoursToolImpl implements AiSdkToolDefinition.Interface<StoreHoursInput> {
    readonly name = "getStoreHours";
    readonly title = "Get store hours";
    readonly description = "Returns the store's opening hours, for one weekday or the whole week.";
    readonly inputSchema = storeHoursInputSchema;
    readonly annotations = { readOnlyHint: true, idempotentHint: true };
    readonly handler = StoreHoursToolHandler;
}

export const StoreHoursTool = AiSdkToolDefinition.createImplementation({
    implementation: StoreHoursToolImpl,
    dependencies: []
});
