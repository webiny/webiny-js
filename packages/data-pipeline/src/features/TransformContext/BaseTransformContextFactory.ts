import type { BaseTransformContext } from "./abstractions.js";
import { BaseTransformContextFactory as FactoryAbstraction } from "./abstractions.js";
import { Commands } from "~/domain/transform/commands/Commands.js";
import { PipelineLogger } from "~/features/PipelineLogger/index.js";

class BaseTransformContextFactoryImpl implements FactoryAbstraction.Interface {
    public constructor(private readonly logger: PipelineLogger.Interface) {}

    public create<TRecord>(
        params: FactoryAbstraction.CreateParams<TRecord>
    ): FactoryAbstraction.CreateResult<TRecord> {
        const commands = new Commands();
        let original: Readonly<TRecord> | undefined;
        let blackholed = false;

        const ctx: BaseTransformContext.Interface<TRecord> = {
            record: structuredClone(params.record),
            /* Cloned on the first read: most transformers never need it, and records can be large. */
            get original() {
                return (original ??= Object.freeze(structuredClone(params.record)));
            },
            logger: this.logger,
            replace(newRecord) {
                ctx.record = newRecord;
            },
            addCommand(command) {
                commands.add(command);
            },
            blackhole() {
                blackholed = true;
            },
            get isBlackholed() {
                return blackholed;
            }
        };

        return { ctx, commands };
    }
}

export const BaseTransformContextFactory = FactoryAbstraction.createImplementation({
    implementation: BaseTransformContextFactoryImpl,
    dependencies: [PipelineLogger]
});
