import { beforeEach } from "vitest";
import { resetLoggedMessages } from "~tests/api/__helpers/CapturingLogger.js";
import { resetCallLog } from "~tests/api/__helpers/callLog.js";
import { resetCmsEntryReads } from "~tests/api/__helpers/CountingCmsEntryReads.js";
import { resetReviewGetFaults } from "~tests/api/__helpers/FailingReviewGet.js";
import { resetReviewSaveFaults } from "~tests/api/__helpers/FailingReviewSave.js";
import { fakeGetTask } from "~tests/api/__helpers/FakeGetTask.js";
import { resetFakeEditor } from "~tests/api/__helpers/FakeReviewTargetEditor.js";
import { resetFakeTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { resetTenantFault } from "~tests/api/__helpers/FaultyTenantContext.js";
import { resetGoneAfterList } from "~tests/api/__helpers/GoneAfterListReviews.js";
import { recordingCleanup } from "~tests/api/__helpers/RecordingCleanupTaskSubtree.js";
import { resetRecordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { resetRecordedSyncs } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { resetStaleCheckBypassStates } from "~tests/api/__helpers/RecordingStaleCheck.js";
import { resetRoutingFakes } from "~tests/api/__helpers/routingContext.js";

/**
 * Every helper that keeps module-level state starts each test empty, so a test never sees what an
 * earlier test of its file left behind. A test file's own `beforeEach` runs after this one. A new
 * helper with module-level state adds its reset here.
 */
beforeEach(() => {
    resetLoggedMessages();
    resetCallLog();
    resetCmsEntryReads();
    resetReviewGetFaults();
    resetReviewSaveFaults();
    fakeGetTask.reset();
    resetFakeEditor();
    resetFakeTasks();
    resetTenantFault();
    resetGoneAfterList();
    recordingCleanup.reset();
    resetRecordedEvents();
    resetRecordedSyncs();
    resetStaleCheckBypassStates();
    resetRoutingFakes();
});
