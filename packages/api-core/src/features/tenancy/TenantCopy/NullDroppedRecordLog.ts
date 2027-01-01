import { DroppedRecordLog } from "@webiny/data-pipeline";

/* The run's stats count what wasn't copied, and the runner logs every record it didn't recognise. */
class NullDroppedRecordLogImpl implements DroppedRecordLog.Interface {
    public add(): void {}

    public flush(): void {}
}

export const NullDroppedRecordLog = DroppedRecordLog.createImplementation({
    implementation: NullDroppedRecordLogImpl,
    dependencies: []
});
