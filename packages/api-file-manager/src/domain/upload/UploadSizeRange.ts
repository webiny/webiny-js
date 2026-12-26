import type { FileManagerSettings } from "~/domain/settings/types.js";

// 1 TB.
const DEFAULT_MAX = 1099511627776;

type SizeSettings = Pick<FileManagerSettings, "uploadMinFileSize" | "uploadMaxFileSize">;

/**
 * The sizes, in bytes, an upload may have: File Manager's upload settings, narrowed by a caller's
 * own limit when it has one. A setting that isn't a number of 0 or more falls back to 0 for the
 * smallest size and 1 TB for the largest.
 */
export class UploadSizeRange {
    private constructor(
        readonly min: number,
        readonly max: number
    ) {}

    static from(settings: SizeSettings, maxFileSize?: number): UploadSizeRange {
        const min = UploadSizeRange.isSize(settings.uploadMinFileSize)
            ? settings.uploadMinFileSize
            : 0;
        let max = UploadSizeRange.isSize(settings.uploadMaxFileSize)
            ? settings.uploadMaxFileSize
            : DEFAULT_MAX;
        if (maxFileSize !== undefined && UploadSizeRange.isSize(maxFileSize) && maxFileSize < max) {
            max = maxFileSize;
        }
        return new UploadSizeRange(min, max);
    }

    private static isSize(value: unknown): value is number {
        return typeof value === "number" && Number.isFinite(value) && value >= 0;
    }

    contains(size: number): boolean {
        return size >= this.min && size <= this.max;
    }
}
