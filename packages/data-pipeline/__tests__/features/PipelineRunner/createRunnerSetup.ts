import { Container } from "@webiny/di";
import { DataPipelineFeature } from "~/index.js";
import { DroppedRecordLog } from "~/index.js";
import { PipelineBuilder } from "~/index.js";
import { PipelineLogger } from "~/index.js";
import { PipelineRunner } from "~/index.js";
import { Processor } from "~/index.js";
import { Scanner } from "~/index.js";
import { TransferredRecordLog } from "~/index.js";
import type { FakeContext } from "~tests/domain/pipeline/fixtures/types.js";
import type { FakeRecord } from "~tests/domain/pipeline/fixtures/types.js";
import type { FakeShard } from "~tests/domain/pipeline/fixtures/types.js";
import type { FakeProcessor } from "~tests/domain/pipeline/fixtures/FakeProcessor.js";
import { FakeProcessorImplementation } from "~tests/domain/pipeline/fixtures/FakeProcessor.js";
import type { FakeScanner } from "~tests/domain/pipeline/fixtures/FakeScanner.js";
import { FakeScannerImplementation } from "~tests/domain/pipeline/fixtures/FakeScanner.js";
import { RecordingDroppedLog } from "./RecordingDroppedLog.js";
import { RecordingLogger } from "./RecordingLogger.js";
import { RecordingTransferredLog } from "./RecordingTransferredLog.js";

export const createRunnerSetup = (records: FakeRecord[] = []) => {
    const container = new Container();
    const logger = new RecordingLogger();
    const droppedLog = new RecordingDroppedLog();
    const transferredLog = new RecordingTransferredLog();

    container.registerInstance(PipelineLogger, logger);
    container.registerInstance(DroppedRecordLog, droppedLog);
    container.registerInstance(TransferredRecordLog, transferredLog);
    container.register(FakeScannerImplementation).inSingletonScope();
    container.register(FakeProcessorImplementation).inSingletonScope();
    DataPipelineFeature.register(container);

    const scanner = container.resolve(Scanner) as FakeScanner;
    const processor = container.resolve(Processor) as FakeProcessor;
    scanner.records = records;

    const createBuilder = (
        name: string,
        config: { scanner?: FakeScanner; processors?: Processor.Interface<any, any>[] } = {}
    ) => {
        return new PipelineBuilder<FakeRecord, FakeContext, FakeShard>({
            name,
            scanner: config.scanner ?? scanner,
            processors: config.processors ?? [processor]
        });
    };

    return {
        container,
        runner: container.resolve(PipelineRunner),
        scanner,
        processor,
        logger,
        droppedLog,
        transferredLog,
        createBuilder
    };
};
