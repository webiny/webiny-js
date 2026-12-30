import { describe, it, expect } from "vitest";
import { InputHandler } from "~/features/kernel/InputHandler.js";
import { InputType } from "~/features/kernel/InputType.js";

import { ChildContainerFactory, RootContainerFactory } from "~/features/kernel/abstractions.js";

import { Kernel } from "~/features/kernel/Kernel.js";

describe("Kernel (DI-native handler app)", () => {
    class HttpInputType implements InputType.Interface {
        matches(input: any): input is any {
            return !!input.method;
        }
        getHandlerAbstraction() {
            return InputHandler;
        }
    }

    const httpType = InputType.createImplementation({
        implementation: HttpInputType,
        dependencies: []
    });

    const httpEvent = { method: "GET", path: "/" };

    const okHandler = () => {
        class OkHandler implements InputHandler.Interface {
            async execute() {
                return "ok";
            }
        }
        return InputHandler.createImplementation({ implementation: OkHandler, dependencies: [] });
    };

    it("dispatches an event like the previous closure", async () => {
        const app = Kernel.init({
            root: container => {
                container.register(httpType);
                container.register(okHandler());
            }
        });

        expect(await app.handle(httpEvent)).toBe("ok");
    });

    it("runs a ChildContainerFactory decorator on every request (the seam)", async () => {
        const calls: string[] = [];

        class CountingChildContainerFactory implements ChildContainerFactory.Interface {
            constructor(private decoratee: ChildContainerFactory.Interface) {}
            async create(root: any, rawArgs: any[]) {
                calls.push("before");
                const child = await this.decoratee.create(root, rawArgs);
                calls.push("after");
                return child;
            }
        }

        const decorator = ChildContainerFactory.createDecorator({
            decorator: CountingChildContainerFactory,
            dependencies: []
        });

        const app = Kernel.init({
            root: container => {
                container.register(httpType);
                container.register(okHandler());
            },
            app: container => {
                container.registerDecorator(decorator);
            }
        });

        expect(await app.handle(httpEvent)).toBe("ok");
        expect(await app.handle(httpEvent)).toBe("ok");

        // Decorator wraps create() once per request (before + after), twice over two invocations.
        expect(calls).toEqual(["before", "after", "before", "after"]);
    });

    it("builds the root container once and reuses it across invocations", async () => {
        let rootBuilds = 0;

        class CountingRootContainerFactory implements RootContainerFactory.Interface {
            constructor(private decoratee: RootContainerFactory.Interface) {}
            async get() {
                const root = await this.decoratee.get();
                rootBuilds++;
                return root;
            }
        }

        let rootSetupCalls = 0;
        const decorator = RootContainerFactory.createDecorator({
            decorator: CountingRootContainerFactory,
            dependencies: []
        });

        const app = Kernel.init({
            root: container => {
                rootSetupCalls++;
                container.register(httpType);
                container.register(okHandler());
            },
            app: container => {
                container.registerDecorator(decorator);
            }
        });

        await app.handle(httpEvent);
        await app.handle(httpEvent);

        // get() is called per request, but the underlying root is built (root setup runs) only once.
        expect(rootBuilds).toBe(2);
        expect(rootSetupCalls).toBe(1);
    });

    it("getRootContainer builds the root eagerly and handle() reuses it", async () => {
        let rootSetupCalls = 0;

        const app = Kernel.init({
            root: container => {
                rootSetupCalls++;
                container.register(httpType);
                container.register(okHandler());
            }
        });

        const root1 = await app.getRootContainer();
        const root2 = await app.getRootContainer();
        await app.handle(httpEvent);

        // Same instance every time; root setup runs exactly once across getter + handle.
        expect(root1).toBe(root2);
        expect(rootSetupCalls).toBe(1);
    });

    it("builds a new root on the next execution after the root's setup failed", async () => {
        let rootSetupCalls = 0;

        const app = Kernel.init({
            root: async container => {
                rootSetupCalls++;
                container.register(httpType);
                if (rootSetupCalls === 1) {
                    throw new Error("The secret can't be read.");
                }
                container.register(okHandler());
            }
        });

        await expect(app.handle(httpEvent)).rejects.toThrow("The secret can't be read.");
        await expect(app.handle(httpEvent)).resolves.toBe("ok");
        await expect(app.handle(httpEvent)).resolves.toBe("ok");
        expect(rootSetupCalls).toBe(2);
    });

    it("makes executions that arrive while the root is being built wait for it", async () => {
        let rootSetupCalls = 0;
        let finishSetup = () => {};
        const setup = new Promise<void>(resolve => {
            finishSetup = resolve;
        });

        const app = Kernel.init({
            root: async container => {
                rootSetupCalls++;
                container.register(httpType);
                await setup;
                container.register(okHandler());
            }
        });

        let settled = 0;
        const roots = [app.getRootContainer(), app.getRootContainer()];
        roots.forEach(root => root.then(() => settled++));
        const response = app.handle(httpEvent);

        await new Promise(resolve => setTimeout(resolve, 0));
        expect(settled).toBe(0);

        finishSetup();
        const [first, second] = await Promise.all(roots);

        expect(first).toBe(second);
        await expect(response).resolves.toBe("ok");
        expect(rootSetupCalls).toBe(1);
    });

    it("rejects every execution that waited for a root whose setup failed, then builds a new one", async () => {
        let rootSetupCalls = 0;

        const app = Kernel.init({
            root: async container => {
                rootSetupCalls++;
                const failing = rootSetupCalls === 1;
                await Promise.resolve();
                if (failing) {
                    throw new Error("The secret can't be read.");
                }
                container.register(httpType);
                container.register(okHandler());
            }
        });

        const results = await Promise.allSettled([app.handle(httpEvent), app.handle(httpEvent)]);

        expect(results.map(result => result.status)).toEqual(["rejected", "rejected"]);
        expect(rootSetupCalls).toBe(1);
        await expect(app.handle(httpEvent)).resolves.toBe("ok");
        expect(rootSetupCalls).toBe(2);
    });
});
