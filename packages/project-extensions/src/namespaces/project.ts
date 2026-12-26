import { ProjectNamespace } from "@webiny/project/extensions/index.js";
import { AutoInstall } from "@webiny/project-extensions-aws/extensions/index.js";

export const Project = {
    ...ProjectNamespace,
    AutoInstall
};
