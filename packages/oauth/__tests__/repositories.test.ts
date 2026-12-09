import { describe, expect, it } from "vitest";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { RecordId } from "~/api/domain/RecordId.js";
import { GRANT_MODEL_ID } from "~/api/domain/constants.js";
import { REFRESH_TOKEN_MODEL_ID } from "~/api/domain/constants.js";
import { AuthorizationCode } from "~/api/domain/AuthorizationCode.js";
import { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";
import { DeviceAuthorization } from "~/api/domain/DeviceAuthorization.js";
import { Grant } from "~/api/domain/Grant.js";
import type { GrantDto } from "~/api/domain/types.js";
import { RefreshToken } from "~/api/domain/RefreshToken.js";
import { CreateAuthorizationRequestUseCase } from "~/api/features/authorizationRequests/createAuthorizationRequest/index.js";
import { GetAuthorizationRequestByIdUseCase } from "~/api/features/authorizationRequests/getAuthorizationRequestById/index.js";
import { DeleteAuthorizationRequestUseCase } from "~/api/features/authorizationRequests/deleteAuthorizationRequest/index.js";
import { CreateAuthorizationCodeUseCase } from "~/api/features/authorizationCodes/createAuthorizationCode/index.js";
import { GetAuthorizationCodeUseCase } from "~/api/features/authorizationCodes/getAuthorizationCode/index.js";
import { ClaimAuthorizationCodeUseCase } from "~/api/features/authorizationCodes/claimAuthorizationCode/index.js";
import { CreateGrantUseCase } from "~/api/features/grants/createGrant/index.js";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { UpdateGrantUseCase } from "~/api/features/grants/updateGrant/index.js";
import { DeleteGrantUseCase } from "~/api/features/grants/deleteGrant/index.js";
import { ListGrantsUseCase } from "~/api/features/grants/listGrants/index.js";
import { CreateRefreshTokenUseCase } from "~/api/features/refreshTokens/createRefreshToken/index.js";
import { GetRefreshTokenUseCase } from "~/api/features/refreshTokens/getRefreshToken/index.js";
import { ClaimRefreshTokenRotationUseCase } from "~/api/features/refreshTokens/claimRefreshTokenRotation/index.js";
import { ReleaseRefreshTokenRotationUseCase } from "~/api/features/refreshTokens/releaseRefreshTokenRotation/index.js";
import { DeleteGrantRefreshTokensUseCase } from "~/api/features/refreshTokens/deleteGrantRefreshTokens/index.js";
import { ListGrantsLastUseUseCase } from "~/api/features/refreshTokens/listGrantsLastUse/index.js";
import { CreateDeviceAuthorizationUseCase } from "~/api/features/deviceAuthorizations/createDeviceAuthorization/index.js";
import { GetDeviceAuthorizationByDeviceCodeUseCase } from "~/api/features/deviceAuthorizations/getDeviceAuthorizationByDeviceCode/index.js";
import { GetDeviceAuthorizationByUserCodeUseCase } from "~/api/features/deviceAuthorizations/getDeviceAuthorizationByUserCode/index.js";
import { UpdateDeviceAuthorizationUseCase } from "~/api/features/deviceAuthorizations/updateDeviceAuthorization/index.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";

const MINUTE = 60 * 1000;

const createGrant = (overrides: Partial<GrantDto> = {}): Grant => {
    const now = Date.now();
    return Grant.fromStored({
        id: RecordId.generate().toString(),
        tenants: ["root"],
        clientId: "test-cli",
        clientName: "Test CLI",
        identity: { id: "user-1", type: "admin", displayName: "John Doe", email: "john@x.com" },
        scope: "webiny",
        resource: "https://api.example.com",
        status: "active",
        createdAt: now,
        expiresAt: now + 60 * MINUTE,
        revokedAt: null,
        ...overrides
    });
};

const createRefreshToken = (grantId: string, token: string, now = Date.now()): RefreshToken => {
    return RefreshToken.create({
        tokenHash: OpaqueToken.from(token).hash(),
        grantId,
        clientId: "test-cli",
        now,
        expiresAt: now + 60 * MINUTE
    });
};

describe("OAuth record use cases", () => {
    it("stores a pending authorization request and treats an expired one as missing", async () => {
        const handler = createOAuthTestHandler();
        const container = await handler.getRootContainer();
        const create = container.resolve(CreateAuthorizationRequestUseCase);
        const get = container.resolve(GetAuthorizationRequestByIdUseCase);
        const remove = container.resolve(DeleteAuthorizationRequestUseCase);

        const now = Date.now();
        const request = AuthorizationRequest.create({
            clientId: "test-cli",
            redirectUri: "http://127.0.0.1:53123/callback",
            state: "state-1",
            codeChallenge: "challenge",
            scope: "webiny",
            resource: "https://api.example.com",
            issuer: "https://api.example.com",
            now,
            lifetime: (10 * MINUTE) / 1000
        });
        const expired = AuthorizationRequest.fromStored({
            ...request.toDto(),
            id: RecordId.generate().toString(),
            expiresAt: now - 1
        });

        expect((await create.execute(request)).isOk()).toBe(true);
        expect((await create.execute(expired)).isOk()).toBe(true);

        expect((await get.execute(request.id)).value?.toDto()).toEqual(request.toDto());
        expect((await get.execute(expired.id)).value).toBe(null);
        expect((await get.execute("never-created")).value).toBe(null);

        expect((await remove.execute(request.id)).isOk()).toBe(true);
        expect((await get.execute(request.id)).value).toBe(null);
    });

    it("reads an authorization request stored before resources as one for the API itself", () => {
        const now = Date.now();
        const { resource: _resource, ...stored } = AuthorizationRequest.create({
            clientId: "test-cli",
            redirectUri: "http://127.0.0.1:53123/callback",
            state: "state-1",
            codeChallenge: "challenge",
            scope: "webiny",
            resource: "https://api.example.com/mcp",
            issuer: "https://api.example.com",
            now,
            lifetime: 600
        }).toDto();

        expect(AuthorizationRequest.fromStored(stored).resource).toBe(null);
    });

    it("finds an authorization code by the hash of the code and remembers it was used", async () => {
        const handler = createOAuthTestHandler();
        const container = await handler.getRootContainer();
        const create = container.resolve(CreateAuthorizationCodeUseCase);
        const get = container.resolve(GetAuthorizationCodeUseCase);
        const claim = container.resolve(ClaimAuthorizationCodeUseCase);

        const code = OpaqueToken.generate().toString();
        const now = Date.now();
        const record = AuthorizationCode.create({
            codeHash: OpaqueToken.from(code).hash(),
            grantId: RecordId.generate().toString(),
            clientId: "test-cli",
            redirectUri: "http://127.0.0.1:53123/callback",
            codeChallenge: "challenge",
            now,
            lifetime: MINUTE / 1000
        });
        await create.execute(record);

        // Stored under the hash: the code itself is never an id.
        expect((await get.execute(code)).value).toBe(null);
        const found = await get.execute(OpaqueToken.from(code).hash());
        expect(found.value).toEqual(record);

        // Single use: once redeemed, a second presentation can be told apart from a bad code.
        const redeemed = await claim.execute(record.codeHash, { id: "first", at: now + 1000 });
        expect(redeemed.value).toBe(true);
        expect((await get.execute(record.codeHash)).value?.toDto()).toMatchObject({
            usedAt: now + 1000,
            redemptionId: "first"
        });

        // Redeemed once only: a later claim loses and leaves the first redemption in place.
        const again = await claim.execute(record.codeHash, { id: "second", at: now + 2000 });
        expect(again.value).toBe(false);
        expect((await get.execute(record.codeHash)).value?.toDto()).toMatchObject({
            redemptionId: "first"
        });

        const expiredCode = OpaqueToken.generate().toString();
        await create.execute(
            AuthorizationCode.fromStored({
                ...record.toDto(),
                codeHash: OpaqueToken.from(expiredCode).hash(),
                expiresAt: now - 1
            })
        );
        expect((await get.execute(OpaqueToken.from(expiredCode).hash())).value).toBe(null);
    });

    it("rotates refresh tokens and deletes every token of a grant", async () => {
        const handler = createOAuthTestHandler();
        const container = await handler.getRootContainer();
        const create = container.resolve(CreateRefreshTokenUseCase);
        const get = container.resolve(GetRefreshTokenUseCase);
        const claimRotation = container.resolve(ClaimRefreshTokenRotationUseCase);
        const releaseRotation = container.resolve(ReleaseRefreshTokenRotationUseCase);
        const deleteGrantTokens = container.resolve(DeleteGrantRefreshTokensUseCase);

        const grantId = RecordId.generate().toString();
        const first = createRefreshToken(grantId, OpaqueToken.generate().toString());
        const second = createRefreshToken(grantId, OpaqueToken.generate().toString());
        const otherGrant = createRefreshToken(
            RecordId.generate().toString(),
            OpaqueToken.generate().toString()
        );
        await create.execute(first);
        await create.execute(second);
        await create.execute(otherGrant);

        expect((await get.execute(first.tokenHash)).value).toEqual(first);

        const rotation = { id: "rotation-1", at: 12345 };
        expect((await claimRotation.execute(first.tokenHash, rotation)).value).toBe(true);
        expect((await get.execute(first.tokenHash)).value?.toDto()).toMatchObject({
            status: "rotated",
            rotatedAt: 12345,
            rotationId: "rotation-1"
        });
        // A token already rotated can't be claimed again, and another exchange's release leaves it.
        const other = { id: "rotation-2", at: 12346 };
        expect((await claimRotation.execute(first.tokenHash, other)).value).toBe(false);
        await releaseRotation.execute(first.tokenHash, other);
        expect((await get.execute(first.tokenHash)).value?.toDto()).toMatchObject({
            rotationId: "rotation-1"
        });

        // The exchange that claimed it can hand it back.
        await releaseRotation.execute(first.tokenHash, rotation);
        expect((await get.execute(first.tokenHash)).value).toEqual(first);

        expect((await deleteGrantTokens.execute(grantId)).isOk()).toBe(true);
        expect((await get.execute(first.tokenHash)).value).toBe(null);
        expect((await get.execute(second.tokenHash)).value).toBe(null);
        expect((await get.execute(otherGrant.tokenHash)).value).toEqual(otherGrant);
    });

    it("lists grants by a tenant they cover and by identity, leaving expired ones out unless asked", async () => {
        const handler = createOAuthTestHandler();
        const container = await handler.getRootContainer();
        const create = container.resolve(CreateGrantUseCase);
        const get = container.resolve(GetGrantUseCase);
        const list = container.resolve(ListGrantsUseCase);
        const update = container.resolve(UpdateGrantUseCase);

        const root = createGrant();
        const acme = createGrant({ tenants: ["acme"] });
        const otherUser = createGrant({
            tenants: ["beta", "acme"],
            identity: { id: "user-2", type: "admin", displayName: "Jane" }
        });
        const expired = createGrant({ expiresAt: Date.now() - 1 });
        for (const grant of [root, acme, otherUser, expired]) {
            expect((await create.execute(grant)).isOk()).toBe(true);
        }

        expect((await get.execute(root.id)).value).toEqual(root);
        expect((await get.execute(expired.id)).value).toBe(null);

        const byTenant = await list.execute({ tenant: "acme" });
        expect(byTenant.value.map(grant => grant.id).sort()).toEqual(
            [acme.id, otherUser.id].sort()
        );

        const byIdentity = await list.execute({ identityId: "user-1" });
        expect(byIdentity.value.map(grant => grant.id).sort()).toEqual([root.id, acme.id].sort());

        const withExpired = await list.execute({ identityId: "user-1", includeExpired: true });
        expect(withExpired.value.map(grant => grant.id).sort()).toEqual(
            [root.id, acme.id, expired.id].sort()
        );

        await update.execute(acme.id, { status: "revoked", revokedAt: 999 });
        expect((await get.execute(acme.id)).value?.toDto()).toMatchObject({
            status: "revoked",
            revokedAt: 999
        });
    });

    it("finds a device login by its user code and by the hash of its device code", async () => {
        const handler = createOAuthTestHandler();
        const container = await handler.getRootContainer();
        const create = container.resolve(CreateDeviceAuthorizationUseCase);
        const getByDeviceCode = container.resolve(GetDeviceAuthorizationByDeviceCodeUseCase);
        const getByUserCode = container.resolve(GetDeviceAuthorizationByUserCodeUseCase);
        const update = container.resolve(UpdateDeviceAuthorizationUseCase);

        const now = Date.now();
        const deviceCode = OpaqueToken.generate().toString();
        const authorization = DeviceAuthorization.create({
            deviceCodeHash: OpaqueToken.from(deviceCode).hash(),
            userCode: "BCDFGHJK",
            clientId: "test-cli",
            scope: "webiny",
            resource: "https://api.example.com",
            interval: 5,
            now,
            lifetime: 10 * 60
        });
        // An older, expired login that once had the same user code.
        await create.execute(
            DeviceAuthorization.fromStored({
                ...authorization.toDto(),
                deviceCodeHash: OpaqueToken.generate().hash(),
                createdAt: now - 20 * MINUTE,
                expiresAt: now - 10 * MINUTE
            })
        );
        await create.execute(authorization);

        expect((await getByUserCode.execute("BCDFGHJK")).value).toEqual(authorization);
        expect((await getByDeviceCode.execute(authorization.deviceCodeHash)).value).toEqual(
            authorization
        );

        await update.execute(authorization.deviceCodeHash, {
            status: "approved",
            grantId: "grant-1"
        });
        expect(
            (await getByDeviceCode.execute(authorization.deviceCodeHash)).value?.toDto()
        ).toMatchObject({
            status: "approved",
            grantId: "grant-1"
        });
    });

    it("reads a device login stored with missing values as one for the API itself, not yet decided", () => {
        const now = Date.now();
        const authorization = DeviceAuthorization.fromStored({
            deviceCodeHash: OpaqueToken.generate().hash(),
            userCode: "BCDFGHJK",
            clientId: "test-cli",
            scope: "webiny",
            status: "pending",
            interval: 5,
            createdAt: now,
            expiresAt: now + 10 * MINUTE
        });

        expect(authorization.toDto()).toMatchObject({
            resource: null,
            grantId: null,
            lastPolledAt: null
        });
    });

    it("writes and reads records with no signed-in user", async () => {
        const handler = createOAuthTestHandler({ identity: null });
        const container = await handler.getRootContainer();
        const get = container.resolve(GetGrantUseCase);

        const grant = createGrant();
        expect((await container.resolve(CreateGrantUseCase).execute(grant)).isOk()).toBe(true);
        expect((await get.execute(grant.id)).value).toEqual(grant);
        const update = container.resolve(UpdateGrantUseCase);
        expect((await update.execute(grant.id, { revokedAt: 1 })).isOk()).toBe(true);
        expect((await container.resolve(DeleteGrantUseCase).execute(grant.id)).isOk()).toBe(true);
        expect((await get.execute(grant.id)).value).toBe(null);
    });

    it("deletes every refresh token of a grant that has more than one batch of them", async () => {
        const handler = createOAuthTestHandler();
        const container = await handler.getRootContainer();
        const create = container.resolve(CreateRefreshTokenUseCase);
        const get = container.resolve(GetRefreshTokenUseCase);

        const grantId = RecordId.generate().toString();
        const tokens = Array.from({ length: 55 }, () => {
            return createRefreshToken(grantId, OpaqueToken.generate().toString());
        });
        for (const token of tokens) {
            await create.execute(token);
        }

        const deleted = await container.resolve(DeleteGrantRefreshTokensUseCase).execute(grantId);
        expect(deleted.isOk()).toBe(true);
        for (const token of [tokens[0], tokens[49], tokens[50], tokens[54]]) {
            expect((await get.execute(token.tokenHash)).value).toBe(null);
        }
    });

    it("reads when each grant was last used from its active refresh token, not its rotated ones", async () => {
        const handler = createOAuthTestHandler();
        const container = await handler.getRootContainer();
        const create = container.resolve(CreateRefreshTokenUseCase);
        const claimRotation = container.resolve(ClaimRefreshTokenRotationUseCase);
        const lastUses = container.resolve(ListGrantsLastUseUseCase);
        const now = Date.now();

        const refreshed = RecordId.generate().toString();
        const retired = createRefreshToken(
            refreshed,
            OpaqueToken.generate().toString(),
            now - 4000
        );
        const current = createRefreshToken(
            refreshed,
            OpaqueToken.generate().toString(),
            now - 3000
        );
        const other = RecordId.generate().toString();
        const otherToken = createRefreshToken(other, OpaqueToken.generate().toString(), now - 2000);
        const unused = RecordId.generate().toString();
        for (const token of [retired, current, otherToken]) {
            await create.execute(token);
        }
        // A rotated token was issued later than the active one: only the active one counts.
        const late = createRefreshToken(refreshed, OpaqueToken.generate().toString(), now);
        await create.execute(late);
        await claimRotation.execute(late.tokenHash, { id: "rotation-1", at: now });
        await claimRotation.execute(retired.tokenHash, { id: "rotation-2", at: now - 3000 });

        const result = await lastUses.execute([refreshed, other, unused]);

        expect(result.isOk()).toBe(true);
        expect(result.value.of(refreshed)).toBe(now - 3000);
        expect(result.value.of(other)).toBe(now - 2000);
        expect(result.value.of(unused)).toBe(null);
        expect((await lastUses.execute([])).value.of(refreshed)).toBe(null);

        // Many grants are read in batches: one in a later batch is still found.
        const many = Array.from({ length: 250 }, () => RecordId.generate().toString());
        const batched = await lastUses.execute([refreshed, ...many, other]);
        expect(batched.isOk()).toBe(true);
        expect(batched.value.of(refreshed)).toBe(now - 3000);
        expect(batched.value.of(other)).toBe(now - 2000);
    });

    it("saves records in the root tenant when used on a sub-tenant's request", async () => {
        const handler = createOAuthTestHandler();
        const grant = createGrant({ tenants: ["acme"] });
        const token = createRefreshToken(grant.id, OpaqueToken.generate().toString());

        const fromAcme = await handler.withTenant("acme", async scope => {
            await scope.resolve(CreateGrantUseCase).execute(grant);
            await scope.resolve(CreateRefreshTokenUseCase).execute(token);
            const readBack = await scope.resolve(GetGrantUseCase).execute(grant.id);

            // Acme's own CMS doesn't have it.
            const model = await scope.resolve(GetModelUseCase).execute(GRANT_MODEL_ID);
            const inAcme = await scope
                .resolve(GetEntryByIdUseCase)
                .execute(model.value!, `${grant.id}#0001`);
            return { readBack: readBack.value, inAcme: inAcme.isOk() };
        });

        expect(fromAcme.readBack).toEqual(grant);
        expect(fromAcme.inAcme).toBe(false);

        // Root's CMS has both, stored under the grant id and the token's hash.
        const root = await handler.getRootContainer();
        const getEntry = async (modelId: string, id: string) => {
            const model = await root.resolve(GetModelUseCase).execute(modelId);
            const entry = await root
                .resolve(GetEntryByIdUseCase)
                .execute(model.value!, `${id}#0001`);
            return entry.isOk() ? entry.value : null;
        };

        expect(await getEntry(GRANT_MODEL_ID, grant.id)).toMatchObject({
            tenant: "root",
            values: { tenants: ["acme"], identityId: "user-1" }
        });
        expect(await getEntry(REFRESH_TOKEN_MODEL_ID, token.tokenHash)).toMatchObject({
            tenant: "root",
            values: { grantId: grant.id, status: "active" }
        });
    });
});
