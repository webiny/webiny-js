import { createBuildFunction } from "@webiny/build-tools";
import { createWatchFunction } from "@webiny/build-tools";

export default {
    commands: {
        build: createBuildFunction({ cwd: import.meta.dirname }),
        watch: createWatchFunction({ cwd: import.meta.dirname })
    }
};
