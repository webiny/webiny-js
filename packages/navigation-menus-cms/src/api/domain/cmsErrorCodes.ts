/**
 * Codes of the Headless CMS errors the bridge reacts to. Compared by `error.code`, because
 * `instanceof` fails across duplicated module instances.
 */
export const CMS_MODEL_NOT_FOUND = "Cms/Model/NotFound";
export const CMS_MODEL_NOT_AUTHORIZED = "Cms/Model/NotAuthorized";
export const CMS_ENTRY_NOT_AUTHORIZED = "Cms/Entry/NotAuthorized";
