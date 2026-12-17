import type { SecurityPermission } from "@webiny/api-core/types/security.js";

const GROUP_READ: SecurityPermission = { name: "cms.contentModelGroup", rwd: "r" };
const MODEL_READ: SecurityPermission = { name: "cms.contentModel", rwd: "r" };

export const CMS_READER: SecurityPermission[] = [
    GROUP_READ,
    MODEL_READ,
    { name: "cms.contentEntry", rwd: "r" }
];

export const CMS_WRITER: SecurityPermission[] = [
    GROUP_READ,
    MODEL_READ,
    { name: "cms.contentEntry", rwd: "rw" }
];

export const CMS_DELETER: SecurityPermission[] = [
    GROUP_READ,
    MODEL_READ,
    { name: "cms.contentEntry", rwd: "rwd" }
];

export const CMS_ENTRY_READER_WITHOUT_MODEL: SecurityPermission[] = [
    GROUP_READ,
    { name: "cms.contentEntry", rwd: "r" }
];

export const CMS_READER_WITHOUT_GROUP_READ: SecurityPermission[] = [
    { name: "cms.contentModelGroup", rwd: "w" },
    MODEL_READ,
    { name: "cms.contentEntry", rwd: "r" }
];

export const CMS_OWN_WRITER: SecurityPermission[] = [
    GROUP_READ,
    MODEL_READ,
    { name: "cms.contentEntry", rwd: "rw", own: true }
];

export const CMS_OWN_DELETER: SecurityPermission[] = [
    GROUP_READ,
    MODEL_READ,
    { name: "cms.contentEntry", rwd: "rwd", pw: "p", own: true }
];

export const WORKFLOWS_EDITOR: SecurityPermission = { name: "workflows", editor: true };
export const WORKFLOWS_REASSIGN: SecurityPermission = { name: "workflows", reassign: true };

export const CMS_PUBLISHER: SecurityPermission[] = [
    GROUP_READ,
    MODEL_READ,
    { name: "cms.contentEntry", rwd: "rwd", pw: "p" }
];

export const CMS_FORCE_PUBLISHER: SecurityPermission[] = [
    ...CMS_PUBLISHER,
    { name: "workflows", forcePublish: [{ app: "cms", targets: ["author"] }] }
];
