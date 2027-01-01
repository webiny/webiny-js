import type { BaseTransformContext } from "~/index.js";

export interface FakeRecord {
    id: string;
    type: string;
    payload?: Record<string, unknown>;
}

export interface FakeShard {
    from: number;
    to: number;
}

export interface FakeSlice {
    emitted: string[];
    emit(value: string): void;
    putRecord(record: Record<string, unknown>): void;
}

export type FakeContext = BaseTransformContext.Interface<FakeRecord> & FakeSlice;
