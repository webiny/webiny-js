import { ApiObjectCount } from "@webiny/project-extensions-cloudflare/databases/ApiObjectCount.js";
import type { ApiObjects } from "~/object/types.js";
import type { MeasuredObject } from "./MeasuredObject.js";

const BATCH_SIZE = 4;
/*
 * Far enough above what varies between two measurements next to the database, and below the distance
 * of the nearest other region.
 */
const CLEARLY_SLOWER_MS = 5;

export interface ObjectPickerParams {
    objects: ApiObjects;
    count: number;
    // How far the setup Worker itself is from the database. It runs next to it.
    ownDistanceMs: number;
}

export interface PickedObjects {
    picked: MeasuredObject[];
    measured: MeasuredObject[];
}

/*
 * Cloudflare decides where an object starts, and it stays there. So this starts objects, times a
 * query from each, and picks the ones nearest to the database. The ones in use are kept unless they
 * are clearly slow.
 */
export class ObjectPicker {
    private readonly measured: MeasuredObject[] = [];
    private readonly failures: unknown[] = [];

    constructor(private readonly params: ObjectPickerParams) {}

    async pick(current: string[]): Promise<PickedObjects> {
        const { count } = this.params;
        await this.measureAll(current, false);

        for (let started = 0; started < ApiObjectCount.maxStarted; started += BATCH_SIZE) {
            if (this.getNear().length >= count) {
                break;
            }
            const names = Array.from({ length: BATCH_SIZE }, () => `api-${crypto.randomUUID()}`);
            // oxlint-disable-next-line no-await-in-loop -- most often, the first batch is enough.
            await this.measureAll(names, true);
        }

        if (this.measured.length < count) {
            throw new Error(
                `Only ${this.measured.length} of ${count} API objects could reach the database.`,
                { cause: this.failures[0] }
            );
        }

        const picked = this.getPreferred().slice(0, count);
        // The first request would do this too, but until then an object could start elsewhere again.
        await Promise.all(
            picked.map(({ name }) => this.params.objects.getByName(name).keepLoaded())
        );
        return { picked, measured: this.measured };
    }

    private async measureAll(names: string[], isNew: boolean): Promise<void> {
        const results = await Promise.allSettled(
            names.map(name => this.params.objects.getByName(name).measureDatabaseDistance())
        );
        results.forEach((result, index) => {
            if (result.status === "rejected") {
                this.failures.push(result.reason);
                return;
            }
            this.measured.push({ name: names[index], distanceMs: result.value, isNew });
        });
    }

    private getNear(): MeasuredObject[] {
        const distances = this.measured.map(object => object.distanceMs);
        const nearest = Math.min(this.params.ownDistanceMs, ...distances);
        return this.measured.filter(object => object.distanceMs <= nearest + CLEARLY_SLOWER_MS);
    }

    // The ones in use that are still near, then the rest by distance.
    private getPreferred(): MeasuredObject[] {
        const near = this.getNear();
        const byDistance = [...this.measured].sort((a, b) => a.distanceMs - b.distanceMs);
        const kept = byDistance.filter(object => !object.isNew && near.includes(object));
        const rest = byDistance.filter(object => !kept.includes(object));
        return [...kept, ...rest];
    }
}
