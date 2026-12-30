import { createWatchPackage, createBuildPackage } from "@webiny/build-tools";

export default {
    commands: {
        // The icons are imported as `.svg` files, and the admin app build compiles the ones it uses.
        build: createBuildPackage({ cwd: import.meta.dirname, compileSvg: false }),
        watch: createWatchPackage({ cwd: import.meta.dirname })
    }
};
