import { createAbstraction } from "@webiny/feature/api";

export interface ITransferredRecordLog {
    add(record: unknown, pipelineName: string): void;
    /* Runs after every batch, before the run's place is saved. */
    flush(segment: number): void | Promise<void>;
}

export const TransferredRecordLog = createAbstraction<ITransferredRecordLog>(
    "DataPipeline/TransferredRecordLog"
);

export namespace TransferredRecordLog {
    export type Interface = ITransferredRecordLog;
}
