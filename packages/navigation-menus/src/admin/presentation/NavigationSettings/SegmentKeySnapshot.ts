/** A setting key as it was when its item opened: owned with a value, or absent. */
export interface SegmentKeySnapshot {
    key: string;
    owned: boolean;
    value: unknown;
}
