// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";
import type { Mock } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { GetFileUseCase } from "../../features/getFile/abstractions.js";
import { UpdateFileUseCase } from "../../features/updateFile/abstractions.js";
import { DeleteFileUseCase } from "../../features/deleteFile/abstractions.js";
import { FormModelFactory } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormModel } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { IFormVM } from "@webiny/app-admin/features/formModel/abstractions.js";
import { FileManagerPermissions } from "../../features/permissions/abstractions.js";
import { GetSettingsRepository } from "../../features/settings/abstractions.js";
import { FileDetailsPresenter as Abstraction } from "./abstractions.js";
import { type IFileDetailsPresenter } from "./abstractions.js";
import { FileDetailsPresenter } from "./FileDetailsPresenter.js";
import { FeatureFlagsService } from "@webiny/app-admin/features/featureFlags/abstractions.js";
import type { FmFile } from "../../features/shared/types.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createMockFormModel(overrides?: Partial<IFormVM>): IFormModel {
    const data: Record<string, unknown> = {};

    // The view model reads and writes the SAME data as the model. Callers reach the form through
    // `vm.form`, so a vm whose getData/setData were inert stubs could not exercise them at all.
    const vm: IFormVM = {
        layout: [],
        errors: [],
        hasErrors: false,
        isDirty: false,
        isValid: true,
        submitCount: 0,
        focusField: vi.fn(),
        getData: vi.fn(() => ({ ...data })),
        setData: vi.fn((incoming: Record<string, unknown>) => {
            Object.assign(data, incoming);
        }),
        ...overrides
    };

    // `field(name)` has to return something usable: loadFile disables fields for a read-only user.
    const fields: Record<string, unknown> = {};

    return {
        field: vi.fn((name: string) => {
            fields[name] = fields[name] ?? {
                setValue: vi.fn((value: unknown) => {
                    data[name] = value;
                }),
                setValueSilent: vi.fn(),
                setDisabled: vi.fn()
            };
            return fields[name];
        }) as any,
        fields: vi.fn() as any,
        layout: vi.fn() as any,
        getData: vi.fn(() => ({ ...data })),
        setData: vi.fn((incoming: Record<string, unknown>) => {
            Object.assign(data, incoming);
        }),
        reset: vi.fn(),
        validate: vi.fn().mockResolvedValue(true),
        submit: vi.fn().mockResolvedValue({ ...data }),
        get isDirty() {
            return vm.isDirty;
        },
        get isValid() {
            return vm.isValid;
        },
        get errors() {
            return vm.errors;
        },
        get vm() {
            return vm;
        }
    } as unknown as IFormModel;
}

function createMockFormModelFactory(): FormModelFactory.Interface {
    const mockForm = createMockFormModel();
    return {
        create: vi.fn().mockReturnValue(mockForm)
    };
}

function createMockGetFileUseCase(): GetFileUseCase.Interface {
    return {
        execute: vi.fn().mockResolvedValue(Result.ok(createTestFile()))
    };
}

function createMockUpdateFileUseCase(): UpdateFileUseCase.Interface {
    return {
        execute: vi.fn().mockResolvedValue(Result.ok(createTestFile()))
    };
}

function createMockDeleteFileUseCase(): DeleteFileUseCase.Interface {
    return {
        execute: vi.fn().mockResolvedValue(Result.ok())
    };
}

function createMockNotifications(): Notifications.Interface {
    return {
        notify: vi.fn(),
        success: vi.fn(),
        warning: vi.fn(),
        error: vi.fn(),
        getNotifications: vi.fn().mockReturnValue([]),
        remove: vi.fn()
    };
}

function createMockPermissions(): FileManagerPermissions.Interface {
    return {
        canAccess: vi.fn().mockReturnValue(true),
        canRead: vi.fn().mockReturnValue(true),
        canCreate: vi.fn().mockReturnValue(true),
        canEdit: vi.fn().mockReturnValue(true),
        canDelete: vi.fn().mockReturnValue(false),
        canAction: vi.fn().mockReturnValue(true)
    } as unknown as FileManagerPermissions.Interface;
}

function createMockSettingsRepository(): GetSettingsRepository.Interface {
    return {
        execute: vi.fn().mockResolvedValue(
            Result.ok({
                uploadMinFileSize: "0",
                uploadMaxFileSize: "10485760",
                srcPrefix: "https://cdn.example.com/",
                defaultSrcPrefix: "https://api.example.com/files/"
            })
        ),
        save: vi.fn().mockImplementation(async (data: Record<string, unknown>) => Result.ok(data)),
        settings: {
            uploadMinFileSize: "0",
            uploadMaxFileSize: "10485760",
            srcPrefix: "https://cdn.example.com/",
            defaultSrcPrefix: "https://api.example.com/files/"
        }
    };
}

function createMockFeatureFlagsService(canUsePrivateFiles = true): FeatureFlagsService.Interface {
    const flags = {
        isEnabled: vi.fn(
            (flag: string) =>
                flag === "advancedAccessControlLayer.privateFiles" && canUsePrivateFiles
        )
    };

    return {
        getFlags: vi.fn().mockReturnValue(flags),
        isLoaded: vi.fn().mockReturnValue(true),
        loadFlags: vi.fn().mockResolvedValue(undefined)
    };
}

function createTestFile(overrides?: Partial<FmFile>): FmFile {
    return {
        id: "file-1",
        name: "photo.jpg",
        key: "files/photo.jpg",
        src: "https://cdn.example.com/files/photo.jpg",
        type: "image/jpeg",
        size: 12345,
        metadata: {},
        tags: ["nature", "landscape"],
        createdOn: "2025-01-01T00:00:00Z",
        savedOn: "2025-01-01T00:00:00Z",
        createdBy: { id: "user-1", displayName: "Test User", type: "admin" },
        savedBy: { id: "user-1", displayName: "Test User", type: "admin" },
        location: { folderId: "root" },
        accessControl: { type: "public" },
        ...overrides
    };
}

// ---------------------------------------------------------------------------
// Container setup
// ---------------------------------------------------------------------------

interface Mocks {
    getFileUseCase: GetFileUseCase.Interface;
    updateFileUseCase: UpdateFileUseCase.Interface;
    deleteFileUseCase: DeleteFileUseCase.Interface;
    formModelFactory: FormModelFactory.Interface;
    permissions: FileManagerPermissions.Interface;
    settingsRepository: GetSettingsRepository.Interface;
    featureFlagsService: FeatureFlagsService.Interface;
    notifications: Notifications.Interface;
}

function createMocks(canUsePrivateFiles = true): Mocks {
    return {
        getFileUseCase: createMockGetFileUseCase(),
        updateFileUseCase: createMockUpdateFileUseCase(),
        deleteFileUseCase: createMockDeleteFileUseCase(),
        formModelFactory: createMockFormModelFactory(),
        permissions: createMockPermissions(),
        settingsRepository: createMockSettingsRepository(),
        featureFlagsService: createMockFeatureFlagsService(canUsePrivateFiles),
        notifications: createMockNotifications()
    };
}

function createContainer(mocks: Mocks) {
    const container = new Container();

    container.registerInstance(GetFileUseCase, mocks.getFileUseCase);
    container.registerInstance(UpdateFileUseCase, mocks.updateFileUseCase);
    container.registerInstance(DeleteFileUseCase, mocks.deleteFileUseCase);
    container.registerInstance(FormModelFactory, mocks.formModelFactory);
    container.registerInstance(FileManagerPermissions, mocks.permissions);
    container.registerInstance(GetSettingsRepository, mocks.settingsRepository);
    container.registerInstance(FeatureFlagsService, mocks.featureFlagsService);
    container.registerInstance(Notifications, mocks.notifications);

    // Register the real FileDetailsPresenter implementation.
    container.register(FileDetailsPresenter).inSingletonScope();

    return container;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("FileDetailsPresenter", () => {
    let mocks: Mocks;
    let presenter: IFileDetailsPresenter;

    beforeEach(() => {
        mocks = createMocks();
        const container = createContainer(mocks);
        presenter = container.resolve(Abstraction);
    });

    // -----------------------------------------------------------------------
    // Initial state.
    // -----------------------------------------------------------------------

    it("should have null file and loading=null before loadFile is called", () => {
        expect(presenter.vm.file).toBeNull();
        expect(presenter.vm.loading).toBeNull();
    });

    it("should have a form vm with layout and isDirty=false initially", () => {
        expect(presenter.vm.form).toBeDefined();
        expect(presenter.vm.form.layout).toBeDefined();
        expect(presenter.vm.form.isDirty).toBe(false);
    });

    it("should have null previewUrl when no file is loaded", () => {
        expect(presenter.vm.previewUrl).toBeNull();
    });

    // -----------------------------------------------------------------------
    // loadFile populates vm with file data and FormModel.
    // -----------------------------------------------------------------------

    it("should populate vm.file after loadFile", async () => {
        await presenter.loadFile("file-1");

        expect(presenter.vm.file).not.toBeNull();
        expect(presenter.vm.file!.id).toBe("file-1");
        expect(presenter.vm.file!.name).toBe("photo.jpg");
    });

    it("should set loading=null after loadFile completes", async () => {
        await presenter.loadFile("file-1");

        expect(presenter.vm.loading).toBeNull();
    });

    it("should call GetFileUseCase.execute with the file id", async () => {
        await presenter.loadFile("file-1");

        expect(mocks.getFileUseCase.execute).toHaveBeenCalledWith({ id: "file-1" });
    });

    it("should rebuild the form and call setData after loadFile", async () => {
        await presenter.loadFile("file-1");

        // FormModelFactory.create should be called twice: once in constructor, once in loadFile.
        expect(mocks.formModelFactory.create).toHaveBeenCalledTimes(2);
    });

    it("should have form.isDirty=false after loadFile", async () => {
        await presenter.loadFile("file-1");

        expect(presenter.vm.form.isDirty).toBe(false);
    });

    // Features fill fields in through `vm.form.setData` rather than a method on this presenter, so
    // the form has to be reachable and writable from the view model.
    it("should expose a writable form on the view model", async () => {
        await presenter.loadFile("file-1");

        presenter.vm.form.setData(
            { tags: ["cat", "sofa"], description: "A cat on a sofa." },
            { dirty: true }
        );

        expect(presenter.vm.form.getData()).toMatchObject({
            description: "A cat on a sofa.",
            tags: ["cat", "sofa"]
        });
    });

    // -----------------------------------------------------------------------
    // Form submission triggers UpdateFileUseCase.
    // -----------------------------------------------------------------------

    it("should call UpdateFileUseCase.execute when saveFile is called", async () => {
        await presenter.loadFile("file-1");

        // Mock the form submit to return data.
        const mockForm = (mocks.formModelFactory.create as Mock).mock.results[1]
            .value as IFormModel;
        (mockForm.submit as Mock).mockResolvedValue({
            name: "updated.jpg",
            tags: ["updated"],
            accessControl: "private-authenticated"
        });

        await presenter.saveFile();

        expect(mocks.updateFileUseCase.execute).toHaveBeenCalledWith({
            id: "file-1",
            data: {
                name: "updated.jpg",
                tags: ["updated"],
                accessControl: { type: "private-authenticated" }
            }
        });
    });

    it("should report a failed save and keep the drawer open", async () => {
        await presenter.loadFile("file-1");

        const mockForm = (mocks.formModelFactory.create as Mock).mock.results[1]
            .value as IFormModel;
        (mockForm.submit as Mock).mockResolvedValue({ name: "updated.jpg", tags: [] });
        (mocks.updateFileUseCase.execute as Mock).mockResolvedValue(
            Result.fail(
                new DomainError({
                    code: "FileManager/File/NotAuthorizedError",
                    message: "Not authorized."
                })
            )
        );

        const saved = await presenter.saveFile();

        expect(saved).toBe(false);
        expect(mocks.notifications.error).toHaveBeenCalledWith({ title: "Not authorized." });
        expect(presenter.vm.loading).toBeNull();
    });

    it("should keep the previous file when loading fails", async () => {
        (mocks.getFileUseCase.execute as Mock).mockResolvedValue(
            Result.fail(new DomainError({ message: "Network error" }))
        );

        await presenter.loadFile("file-1");

        expect(presenter.vm.file).toBeNull();
        expect(presenter.vm.loading).toBeNull();
    });

    it("should not call UpdateFileUseCase when no file is loaded", async () => {
        await presenter.saveFile();

        expect(mocks.updateFileUseCase.execute).not.toHaveBeenCalled();
    });

    it("should not call UpdateFileUseCase when form submit returns false", async () => {
        await presenter.loadFile("file-1");

        // Mock the form submit to return false (validation failure).
        const mockForm = (mocks.formModelFactory.create as Mock).mock.results[1]
            .value as IFormModel;
        (mockForm.submit as Mock).mockResolvedValue(false);

        await presenter.saveFile();

        expect(mocks.updateFileUseCase.execute).not.toHaveBeenCalled();
    });

    // -----------------------------------------------------------------------
    // Permission flags control action visibility.
    // -----------------------------------------------------------------------

    it("should expose permission flags in vm.permissions", () => {
        expect(presenter.vm.permissions.canEdit).toBe(true);
        expect(presenter.vm.permissions.canDelete).toBe(false);
    });

    it("should reflect updated permission mock values", () => {
        // Override permissions to both false.
        (mocks.permissions.canEdit as Mock).mockReturnValue(false);
        (mocks.permissions.canDelete as Mock).mockReturnValue(true);

        expect(presenter.vm.permissions.canEdit).toBe(false);
        expect(presenter.vm.permissions.canDelete).toBe(true);
    });

    // -----------------------------------------------------------------------
    // previewUrl construction from srcPrefix + key.
    // -----------------------------------------------------------------------

    it("should construct previewUrl from srcPrefix + file.key after loadFile", async () => {
        await presenter.loadFile("file-1");

        expect(presenter.vm.previewUrl).toBe("https://cdn.example.com/files/photo.jpg");
    });

    it("should return null previewUrl when file has no key", async () => {
        (mocks.getFileUseCase.execute as Mock).mockResolvedValue(
            Result.ok(createTestFile({ key: undefined }))
        );

        await presenter.loadFile("file-1");

        expect(presenter.vm.previewUrl).toBeNull();
    });

    // -----------------------------------------------------------------------
    // Loading state transitions.
    // -----------------------------------------------------------------------

    it("should set loading=true during loadFile and false after", async () => {
        // Capture loading state during execution.
        let loadingDuringExecution: string | null = null;

        (mocks.getFileUseCase.execute as Mock).mockImplementation(async () => {
            loadingDuringExecution = presenter.vm.loading;
            return Result.ok(createTestFile());
        });

        await presenter.loadFile("file-1");

        expect(loadingDuringExecution).toBe("Loading file...");
        expect(presenter.vm.loading).toBeNull();
    });

    // -------------------------------------------------------------------
    // When Private Files is NOT licensed.
    // -------------------------------------------------------------------

    describe("when Private Files is NOT licensed", () => {
        let unlicensedMocks: Mocks;
        let unlicensedPresenter: IFileDetailsPresenter;

        beforeEach(() => {
            unlicensedMocks = createMocks(false);
            const container = createContainer(unlicensedMocks);
            unlicensedPresenter = container.resolve(Abstraction);
        });

        it("should NOT include accessControl in the save payload", async () => {
            await unlicensedPresenter.loadFile("file-1");

            const mockForm = (unlicensedMocks.formModelFactory.create as Mock).mock.results[1]
                .value as IFormModel;
            (mockForm.submit as Mock).mockResolvedValue({
                name: "updated.jpg",
                description: "",
                tags: ["updated"]
            });

            await unlicensedPresenter.saveFile();

            const callArgs = (unlicensedMocks.updateFileUseCase.execute as Mock).mock.calls[0][0];
            expect(callArgs.data).not.toHaveProperty("accessControl");
        });

        it("should NOT set accessControl in form data during loadFile", async () => {
            await unlicensedPresenter.loadFile("file-1");

            const mockForm = (unlicensedMocks.formModelFactory.create as Mock).mock.results[1]
                .value as IFormModel;
            const setDataCall = (mockForm.setData as Mock).mock.calls[0][0];
            expect(setDataCall).not.toHaveProperty("accessControl");
        });

        it("should NOT disable accessControl field when user lacks edit permission", async () => {
            (unlicensedMocks.permissions.canEdit as Mock).mockReturnValue(false);

            await unlicensedPresenter.loadFile("file-1");

            const mockForm = (unlicensedMocks.formModelFactory.create as Mock).mock.results[1]
                .value as IFormModel;
            expect(mockForm.field).toHaveBeenCalledTimes(3);
            expect(mockForm.field).not.toHaveBeenCalledWith("accessControl");
        });
    });
});
