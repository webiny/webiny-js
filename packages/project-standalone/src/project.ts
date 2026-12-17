import { ProjectNamespace } from "@webiny/project/extensions/index.js";

// `AutoInstall` stays out: it has no meaning without a deploy.
export const Project = {
    ...ProjectNamespace
};
