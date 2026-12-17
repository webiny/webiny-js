import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import {
    createRegisterBuildParamPlugin,
    createRegisterExtensionPlugin,
    createRegisterRootExtensionPlugin,
    registerBuildParams,
    registerExtensions,
    registerRootExtensions
} from "~/index.js";

describe("root extensions", () => {
    const applied = () => {
        const calls: string[] = [];
        const plugins = [
            createRegisterBuildParamPlugin(() => {
                calls.push("buildParam");
            }),
            createRegisterRootExtensionPlugin(() => {
                calls.push("root");
            }),
            createRegisterExtensionPlugin(() => {
                calls.push("request");
            })
        ];
        return { calls, plugins };
    };

    it("are applied by registerRootExtensions only, to the container it's given", async () => {
        const { calls, plugins } = applied();
        const root = new Container();
        const seen: Container[] = [];
        await registerRootExtensions(root, [
            ...plugins,
            createRegisterRootExtensionPlugin(ctx => {
                seen.push(ctx.container);
            })
        ]);

        expect(calls).toEqual(["root"]);
        expect(seen).toEqual([root]);
    });

    it("are skipped by a request's registerExtensions and by registerBuildParams", async () => {
        const { calls, plugins } = applied();
        await registerExtensions(new Container(), plugins);
        await registerBuildParams(new Container(), plugins);

        expect(calls).toEqual(["request", "buildParam"]);
    });
});
