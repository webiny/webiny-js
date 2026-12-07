/** Whether a record that expires at `expiresAt` (ms) no longer counts. A record without one never expires. */
export const isExpired = (expiresAt: number | null | undefined, now: number): boolean => {
    if (typeof expiresAt !== "number") {
        return false;
    }
    return expiresAt <= now;
};
