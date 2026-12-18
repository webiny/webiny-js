import type { UserUploadOwner } from "./UserUploadOwner.js";
import { FolderPrefix } from "~/domain/file/FolderPrefix.js";
import { PermanentUploadKey } from "./PermanentUploadKey.js";

const PERMANENT_ROOT = "uploads";
const TEMPORARY_ROOT = "tmp";

// How many days a temporary file is kept, at least. Messages that tell users about it use this too.
export const TEMPORARY_UPLOAD_DAYS = 7;

// Today and the `TEMPORARY_UPLOAD_DAYS` before it (UTC) are kept.
const KEPT_DAYS = TEMPORARY_UPLOAD_DAYS + 1;

/*
 * How many days before the kept ones count as expired. A cleanup that is missed is made up by the
 * next one, as long as fewer than this many days pass between them.
 */
const EXPIRED_DAYS = 30;

const MS_IN_DAY = 24 * 60 * 60 * 1000;

// `yyyy-mm-dd`, in UTC.
const toDay = (date: Date): string => date.toISOString().slice(0, 10);

interface UserUploadFolderParams {
    owner: UserUploadOwner;
    purpose: { name: string; temporary: boolean };
    /** When the file is uploaded. A temporary folder is named after its day. */
    now: Date;
}

/**
 * Where a file a user uploads without File Manager is stored, relative to the tenant's files.
 *
 * - A permanent file: `uploads/<owner>/<purpose>`.
 * - A temporary file: `tmp/<yyyy-mm-dd>/<owner>`. The day comes first, so the files of a day that
 *   has passed are deleted with one prefix, without listing them.
 *
 * The owner is always in the folder, so whether a key belongs to the caller is a check on the key.
 */
export class UserUploadFolder {
    private constructor(private readonly value: string) {}

    static for(params: UserUploadFolderParams): UserUploadFolder {
        const owner = params.owner.toString();
        if (params.purpose.temporary) {
            const day = toDay(params.now);
            return new UserUploadFolder(`${TEMPORARY_ROOT}/${day}/${owner}`);
        }
        return new UserUploadFolder(`${PERMANENT_ROOT}/${owner}/${params.purpose.name}`);
    }

    /**
     * The folders of the days whose temporary files have expired: from 8 to 37 days before `now`.
     * Each folder holds every temporary file uploaded on that day (UTC), of every user.
     */
    static expiredTemporaryDays(now: Date): FolderPrefix[] {
        const prefixes: FolderPrefix[] = [];
        for (let daysAgo = KEPT_DAYS; daysAgo < KEPT_DAYS + EXPIRED_DAYS; daysAgo++) {
            const day = new Date(now.getTime() - daysAgo * MS_IN_DAY);
            const prefix = FolderPrefix.from(`${TEMPORARY_ROOT}/${toDay(day)}/`);
            prefixes.push(prefix);
        }
        return prefixes;
    }

    /**
     * Temporary files are never delivered by URL: only the server reads them, by key. Leading
     * slashes and dots are ignored, because storage drops leading slashes from a key.
     */
    static isTemporaryKey(key: string): boolean {
        const trimmed = key.replace(/^[/.]+/, "");
        return trimmed.startsWith(`${TEMPORARY_ROOT}/`);
    }

    /**
     * Whether the key is a permanent upload for the purpose, by any owner:
     * `uploads/<owner>/<purpose>/<id>/<name>`. A File Manager file's key never matches.
     */
    static isPermanentKeyFor(key: string, purposeName: string): boolean {
        const segments = key.split("/");
        if (segments.some(segment => segment === "" || segment === "." || segment === "..")) {
            return false;
        }
        return (
            segments.length >= 5 && segments[0] === PERMANENT_ROOT && segments[2] === purposeName
        );
    }

    /**
     * The file id in a permanent upload's key, `uploads/<owner>/<purpose>/<id>/<name>`, or `null`
     * for any other key. Asset delivery finds a file's metadata by this id.
     */
    static permanentFileId(key: string): string | null {
        const segments = key.split("/");
        if (segments[0] !== PERMANENT_ROOT || segments.length < 5 || !segments[3]) {
            return null;
        }
        return segments[3];
    }

    // The owner, id and name stay, so keeping the same temporary upload twice lands on one key.
    static permanentKeyFor(temporaryKey: string, purposeName: string): PermanentUploadKey | null {
        const segments = temporaryKey.split("/");
        if (segments.some(segment => segment === "" || segment === "." || segment === "..")) {
            return null;
        }
        if (segments[0] !== TEMPORARY_ROOT || segments.length < 5) {
            return null;
        }
        const [, , owner, id, ...nameSegments] = segments;
        const name = nameSegments.join("/");
        const key = [PERMANENT_ROOT, owner, purposeName, id, name].join("/");
        return PermanentUploadKey.from({ key, id, name });
    }

    /**
     * The key of a copy of a permanent upload under a new id. The owner, purpose and name stay.
     * The id has to change: delivery metadata is keyed by file id, and one id is one tenant's.
     */
    static copyKeyFor(permanentKey: string, newId: string): PermanentUploadKey | null {
        if (UserUploadFolder.permanentFileId(permanentKey) === null) {
            return null;
        }
        const segments = permanentKey.split("/");
        if (segments.some(segment => segment === "" || segment === "." || segment === "..")) {
            return null;
        }
        const [root, owner, purposeName, , ...nameSegments] = segments;
        const name = nameSegments.join("/");
        const key = [root, owner, purposeName, newId, name].join("/");
        return PermanentUploadKey.from({ key, id: newId, name });
    }

    /**
     * The folder of one permanent upload, `uploads/<owner>/<purpose>/<id>/`, or `null` for any other
     * key. It holds the file and the resized copies asset delivery writes beside it.
     */
    static permanentFileFolder(key: string): FolderPrefix | null {
        const id = UserUploadFolder.permanentFileId(key);
        if (!id) {
            return null;
        }
        const segments = key.split("/").slice(0, 4);
        const folder = `${segments.join("/")}/`;
        return FolderPrefix.from(folder);
    }

    /** Whether the key is a file this owner uploaded, permanent or temporary. */
    static isOwnedBy(key: string, owner: UserUploadOwner): boolean {
        const segments = key.split("/");
        if (segments.some(segment => segment === "" || segment === "." || segment === "..")) {
            return false;
        }
        const name = owner.toString();
        if (segments[0] === PERMANENT_ROOT) {
            return segments.length >= 5 && segments[1] === name;
        }
        if (segments[0] === TEMPORARY_ROOT) {
            return segments.length >= 5 && segments[2] === name;
        }
        return false;
    }

    toString(): string {
        return this.value;
    }
}
