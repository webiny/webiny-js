// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { WorkflowExclusionDto } from "./dto.js";
import type { WorkflowSettingsDto } from "./dto.js";
import { WorkflowSettingsDtoMapper } from "./WorkflowSettingsDtoMapper.js";
import type { WorkflowSettingsUpdate } from "~/admin/settings/domain/types.js";

describe("WorkflowSettingsDtoMapper.fromDto (R317)", () => {
    it("maps every exclusion with its user id, reason and end date", () => {
        const dto: WorkflowSettingsDto = {
            exclusions: [
                { userId: "user-1", reason: "On leave", endsOn: "2026-10-20T21:59:59.999Z" }
            ]
        };

        expect(WorkflowSettingsDtoMapper.fromDto(dto)).toEqual({
            exclusions: [
                { userId: "user-1", reason: "On leave", endsOn: "2026-10-20T21:59:59.999Z" }
            ]
        });
    });

    it("keeps a null reason and a null end date as null", () => {
        const dto: WorkflowSettingsDto = {
            exclusions: [{ userId: "user-1", reason: null, endsOn: null }]
        };

        const result = WorkflowSettingsDtoMapper.fromDto(dto);

        expect(result.exclusions[0]).toEqual({ userId: "user-1", reason: null, endsOn: null });
    });

    it("maps an absent reason and an absent end date to null", () => {
        const exclusion: WorkflowExclusionDto = { userId: "user-1", reason: null, endsOn: null };
        Reflect.deleteProperty(exclusion, "reason");
        Reflect.deleteProperty(exclusion, "endsOn");
        const dto: WorkflowSettingsDto = { exclusions: [exclusion] };

        const result = WorkflowSettingsDtoMapper.fromDto(dto);

        expect(result.exclusions[0].reason).toBeNull();
        expect(result.exclusions[0].endsOn).toBeNull();
    });

    it("keeps the order the server returned, expired entries included", () => {
        const dto: WorkflowSettingsDto = {
            exclusions: [
                { userId: "user-c", reason: null, endsOn: "2020-01-01T00:00:00.000Z" },
                { userId: "user-a", reason: null, endsOn: null },
                { userId: "user-b", reason: "Busy", endsOn: null }
            ]
        };

        const ids = WorkflowSettingsDtoMapper.fromDto(dto).exclusions.map(
            exclusion => exclusion.userId
        );

        expect(ids).toEqual(["user-c", "user-a", "user-b"]);
    });

    it("maps an empty list to an empty list", () => {
        const dto: WorkflowSettingsDto = { exclusions: [] };

        expect(WorkflowSettingsDtoMapper.fromDto(dto)).toEqual({ exclusions: [] });
    });

    it("does not share the list or the entries of the DTO", () => {
        const dto: WorkflowSettingsDto = {
            exclusions: [{ userId: "user-1", reason: null, endsOn: null }]
        };

        const result = WorkflowSettingsDtoMapper.fromDto(dto);

        expect(result.exclusions).not.toBe(dto.exclusions);
        expect(result.exclusions[0]).not.toBe(dto.exclusions[0]);
    });
});

describe("WorkflowSettingsDtoMapper.toDto (R317)", () => {
    it("writes every exclusion with its user id, reason and end date", () => {
        const settings: WorkflowSettingsUpdate = {
            exclusions: [
                { userId: "user-1", reason: "On leave", endsOn: "2026-10-20T21:59:59.999Z" }
            ]
        };

        expect(WorkflowSettingsDtoMapper.toDto(settings)).toEqual({
            exclusions: [
                { userId: "user-1", reason: "On leave", endsOn: "2026-10-20T21:59:59.999Z" }
            ]
        });
    });

    it("sends a null reason and a null end date as null, not as an absent key", () => {
        const settings: WorkflowSettingsUpdate = {
            exclusions: [{ userId: "user-1", reason: null, endsOn: null }]
        };

        const entries = WorkflowSettingsDtoMapper.toDto(settings).exclusions ?? [];
        const entry = entries[0];

        expect(Object.keys(entry)).toEqual(["userId", "reason", "endsOn"]);
        expect(entry.reason).toBeNull();
        expect(entry.endsOn).toBeNull();
    });

    it("keeps the order of the list", () => {
        const settings: WorkflowSettingsUpdate = {
            exclusions: [
                { userId: "user-b", reason: null, endsOn: null },
                { userId: "user-a", reason: null, endsOn: null }
            ]
        };

        const ids = WorkflowSettingsDtoMapper.toDto(settings).exclusions?.map(
            entry => entry.userId
        );

        expect(ids).toEqual(["user-b", "user-a"]);
    });

    it("writes an empty list as an empty list", () => {
        const settings: WorkflowSettingsUpdate = { exclusions: [] };

        expect(WorkflowSettingsDtoMapper.toDto(settings)).toEqual({ exclusions: [] });
    });

    it("does not share the list or the entries of the settings", () => {
        const settings: WorkflowSettingsUpdate = {
            exclusions: [{ userId: "user-1", reason: null, endsOn: null }]
        };

        const dto = WorkflowSettingsDtoMapper.toDto(settings);

        expect(dto.exclusions).not.toBe(settings.exclusions);
        expect(dto.exclusions?.[0]).not.toBe(settings.exclusions?.[0]);
    });
});
