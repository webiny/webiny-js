import { createBuildFunction, createWatchFunction } from "@webiny/build-tools";

export default {
    commands: {
        build: createBuildFunction({
            cwd: import.meta.dirname,
            // The size limit is a Lambda budget. A long-running server loads the bundle once, and
            // this bundle also includes the AWS SDK that Lambda builds leave out.
            enforceMaxBundleSize: false
        }),
        watch: createWatchFunction({ cwd: import.meta.dirname })
    }
};
