export const createWatchAdmin =
    () =>
    async ({ cwd }) => {
        process.env.NODE_ENV = "development";

        // Must be a dynamic import — see rslibCompile.js for the reason.
        const { createRsbuild } = await import("@rsbuild/core");

        // Every package build imports this file. The bundler plugins take much longer to load.
        const { createRsbuildConfig } = await import("./createRsbuildConfig.js");
        const rsbuildConfig = createRsbuildConfig({ cwd });

        const rsbuild = await createRsbuild({ rsbuildConfig });

        await rsbuild.startDevServer();
    };
