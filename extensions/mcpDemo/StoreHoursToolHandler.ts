import { z } from "zod";
import { AiSdkToolHandler } from "webiny/api";

export const storeHoursInputSchema = z.object({
    day: z.string().optional().describe("A weekday, e.g. 'Monday'. Leave out for the whole week.")
});

export type StoreHoursInput = z.infer<typeof storeHoursInputSchema>;

const HOURS: Record<string, string> = {
    Monday: "9:00-17:00",
    Tuesday: "9:00-17:00",
    Wednesday: "9:00-17:00",
    Thursday: "9:00-19:00",
    Friday: "9:00-17:00",
    Saturday: "10:00-14:00",
    Sunday: "closed"
};

class StoreHoursToolHandlerImpl implements AiSdkToolHandler.Interface<StoreHoursInput> {
    async execute(input: StoreHoursInput) {
        if (input.day) {
            return { day: input.day, hours: HOURS[input.day] ?? "unknown day" };
        }
        return { hours: HOURS };
    }
}

export const StoreHoursToolHandler = AiSdkToolHandler.createImplementation({
    implementation: StoreHoursToolHandlerImpl,
    dependencies: []
});
