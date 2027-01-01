import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PipelineRunner } from "~/index.js";
import { PipelineRunnerFactory } from "~/index.js";
import { createRunnerSetup } from "./createRunnerSetup.js";

describe("PipelineRunnerFactory", () => {
    it("creates runners that don't share pipelines", async () => {
        const { container, createBuilder } = createRunnerSetup();
        const factory = container.resolve(PipelineRunnerFactory);
        const pipeline = createBuilder("copy").build();

        const first = factory.create().register(pipeline);
        const second = factory.create().register(pipeline);

        expect(() => first.register(pipeline)).toThrow("already registered");
        await expect(second.run()).resolves.toMatchObject({ checkpoint: null });
    });

    it("creates the runner that is registered, with its decorators", async () => {
        const { container } = createRunnerSetup();
        const runs: unknown[] = [];
        class RecordedRunner implements PipelineRunner.Interface {
            public constructor(private readonly decoratee: PipelineRunner.Interface) {}

            public register(...pipelines: Parameters<PipelineRunner.Interface["register"]>): this {
                this.decoratee.register(...pipelines);
                return this;
            }

            public run(options?: PipelineRunner.RunOptions): Promise<PipelineRunner.RunResult> {
                runs.push(options);
                return this.decoratee.run(options);
            }
        }
        container.registerDecorator(
            PipelineRunner.createDecorator({ decorator: RecordedRunner, dependencies: [] })
        );

        await container.resolve(PipelineRunnerFactory).create().run({ flushEvery: 3 });
        expect(runs).toEqual([{ flushEvery: 3 }]);
    });
});
