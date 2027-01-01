import { BlackholedRecord } from "./BlackholedRecord.js";
import { UnmatchedRecord } from "./UnmatchedRecord.js";

export const RecordDisposition = {
    Blackholed: BlackholedRecord,
    Unmatched: UnmatchedRecord
};

export namespace RecordDisposition {
    export type Blackholed = BlackholedRecord;
    export type Unmatched = UnmatchedRecord;
}
