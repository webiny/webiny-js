import { createFeature } from "@webiny/feature/api";
import { EntryActivityRecorder } from "./EntryActivityRecorder.js";
import { RecordEntriesDeletedInBulk } from "./RecordEntriesDeletedInBulk.js";
import { RecordEntryCreated } from "./RecordEntryCreated.js";
import { RecordEntryDeleted } from "./RecordEntryDeleted.js";
import { RecordEntryMoved } from "./RecordEntryMoved.js";
import { RecordEntryPublished } from "./RecordEntryPublished.js";
import { RecordEntryRepublished } from "./RecordEntryRepublished.js";
import { RecordEntryRestored } from "./RecordEntryRestored.js";
import { RecordEntryRevisionCreated } from "./RecordEntryRevisionCreated.js";
import { RecordEntryRevisionDeleted } from "./RecordEntryRevisionDeleted.js";
import { RecordEntryRevisionDescribed } from "./RecordEntryRevisionDescribed.js";
import { RecordEntryUnpublished } from "./RecordEntryUnpublished.js";
import { RecordEntryUpdated } from "./RecordEntryUpdated.js";

/**
 * Records every write to a CMS entry: one thin handler per after-event. A coverage test reads the
 * CMS source, so a new after-event upstream fails a test instead of silently going unrecorded.
 */
export const CaptureEntryActivityFeature = createFeature({
    name: "ActivityLog/CaptureEntryActivity",
    register(container) {
        container.register(EntryActivityRecorder).inSingletonScope();

        container.register(RecordEntryCreated);
        container.register(RecordEntryUpdated);
        container.register(RecordEntryRevisionCreated);
        container.register(RecordEntryRevisionDeleted);
        container.register(RecordEntryPublished);
        container.register(RecordEntryUnpublished);
        container.register(RecordEntryRepublished);
        container.register(RecordEntryMoved);
        container.register(RecordEntryDeleted);
        container.register(RecordEntryRestored);
        container.register(RecordEntriesDeletedInBulk);
        container.register(RecordEntryRevisionDescribed);
    }
});
