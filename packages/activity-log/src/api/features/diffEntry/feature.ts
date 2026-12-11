import { createFeature } from "@webiny/feature/api";
import { EntryDiffer } from "./EntryDiffer.js";

/** Turns two revisions of an entry into the list of fields that changed. */
export const DiffEntryFeature = createFeature({
    name: "ActivityLog/DiffEntry",
    register(container) {
        // Stateless, so one instance serves every request.
        container.register(EntryDiffer).inSingletonScope();
    }
});
