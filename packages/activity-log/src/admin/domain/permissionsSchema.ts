import { createPermissionSchema } from "@webiny/app-admin";

/**
 * The activity log's permissions as the role editor shows them. The same schema as the API's, plus
 * descriptions: someone granting a permission should see what it leaves exposed without reading a
 * design document.
 */
export const ACTIVITY_LOG_PERMISSIONS_SCHEMA = createPermissionSchema({
    prefix: "activityLog",
    fullAccess: true,
    entities: [
        {
            id: "timeline",
            title: "Activity timeline",
            description:
                "Read the activity timeline of an entry: what changed, when, and which fields. " +
                "Read access to the entry is still required, so this grants nothing for entries " +
                "the role can't already read.",
            permission: "activityLog.timeline",
            scopes: ["full"]
        },
        {
            id: "actor",
            title: "Activity actor identity",
            /*
             * Says plainly what it doesn't hide. A record names the revision it landed on, and the
             * entry names the last person to save each revision, so a reader can match the two.
             * Taking the revision off records wouldn't close that (timestamps match too), and the
             * name is shown on the entry to anyone who can read it anyway.
             */
            description:
                "See who did each thing, and filter the timeline by person. It doesn't hide the " +
                "last person to save a revision: the entry already shows that name, and it can " +
                "be matched to a timeline record. It does hide who approved, rejected, took over, " +
                "trashed, restored or moved an entry.",
            permission: "activityLog.actor",
            scopes: ["full"]
        }
    ]
});
