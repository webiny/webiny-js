import { ApiExtension } from "@webiny/project/extensions/index.js";
import { BuildParam } from "@webiny/project/extensions/index.js";
import { ApiRoute } from "./extensions/ApiRoute.js";
import { BackgroundTasks } from "@webiny/project/extensions/api/index.js";
import { ModelFieldCompression as CmsModelFieldCompression } from "@webiny/project/extensions/api/index.js";
import { MailerSmtp } from "@webiny/mailer-smtp";

export const Api = {
    Extension: ApiExtension,
    Route: ApiRoute,
    BackgroundTasks: BackgroundTasks,
    Mailer: {
        Smtp: MailerSmtp
    },
    Cms: {
        ModelFieldCompression: CmsModelFieldCompression
    },
    BuildParam: BuildParam
};
