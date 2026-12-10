import type { UserUploadOwner } from "./UserUploadOwner.js";

const PERMANENT_ROOT = "uploads";
const TEMPORARY_ROOT = "tmp";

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
            return new UserUploadFolder(`${TEMPORARY_ROOT}/${toDay(params.now)}/${owner}`);
        }
        return new UserUploadFolder(`${PERMANENT_ROOT}/${owner}/${params.purpose.name}`);
    }

    /**
     * The folder that holds every temporary file uploaded on a day (UTC), ending in `/`. Deleting
     * it deletes all of that day's temporary files, of every user.
     */
    static temporaryDayPrefix(day: Date): string {
        return `${TEMPORARY_ROOT}/${toDay(day)}/`;
    }

    /**
     * Temporary files are never delivered by URL: only the server reads them, by key. Leading
     * slashes and dots are ignored, because storage drops leading slashes from a key.
     */
    static isTemporaryKey(key: string): boolean {
        const trimmed = key.replace(/^[/.]+/, "");
        return trimmed.startsWith(`${TEMPORARY_ROOT}/`);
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
