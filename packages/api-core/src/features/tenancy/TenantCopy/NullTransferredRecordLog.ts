import { TransferredRecordLog } from "@webiny/data-pipeline";

class NullTransferredRecordLogImpl implements TransferredRecordLog.Interface {
    public add(): void {}

    public flush(): void {}
}

export const NullTransferredRecordLog = TransferredRecordLog.createImplementation({
    implementation: NullTransferredRecordLogImpl,
    dependencies: []
});
