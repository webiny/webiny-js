import { createPermissionSchema } from "@webiny/api-core/features/security/permissions/index.js";

/**
 * Who may read an entry's activity timeline, and who may see the people in it.
 *
 * Both are global, not per model: a timeline is only served to someone who can read the entry, and
 * the CMS already scopes that by model. A per-model activity permission would be a second place to
 * say which models a person may see, and the two would drift.
 *
 * Named `activityLog.*` rather than under `cms.`, because records are keyed by target type and other
 * kinds of target may be recorded later.
 *
 * The admin declares the same schema, with descriptions, for the role editor.
 */
export const ACTIVITY_LOG_PERMISSIONS_SCHEMA = createPermissionSchema({
    prefix: "activityLog",
    fullAccess: true,
    entities: [
        {
            id: "timeline",
            title: "Activity timeline",
            permission: "activityLog.timeline",
            scopes: ["full"]
        },
        {
            id: "actor",
            title: "Activity actor identity",
            permission: "activityLog.actor",
            scopes: ["full"]
        }
    ]
});
