import { ProjectNamespace } from "@webiny/project/extensions/index.js";

/*
 * Standalone ships only the shared members. `AutoInstall` stays AWS-only because it has no meaning
 * without a deploy.
 */
export const Project = {
    ...ProjectNamespace
};
