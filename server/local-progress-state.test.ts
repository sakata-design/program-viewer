import { describe, expect, it } from "vitest";
import {
  getTrackCourseProgress,
  parseLocalProgressState,
  setTrackCourseProgress,
  updateTrackCourseItemStatus,
} from "@shared/localProgress";

describe("local progress state", () => {
  it("parses only the current track-scoped progress shape", () => {
    const parsed = parseLocalProgressState({
      "foundation-track": {
        ai: {
          intro: "completed",
        },
      },
      invalid: ["legacy"],
      another: {
        bad: {
          intro: "done",
        },
      },
    });

    expect(parsed).toEqual({
      "foundation-track": {
        ai: {
          intro: "completed",
        },
      },
    });
  });

  it("keeps progress isolated per course inside the shared foundation roadmap", () => {
    const foundationState = updateTrackCourseItemStatus(
      {},
      "foundation-track",
      "ai",
      "item-1",
      "completed"
    );
    const nextState = updateTrackCourseItemStatus(
      foundationState,
      "foundation-track",
      "git",
      "item-1",
      "in_progress"
    );

    expect(getTrackCourseProgress(nextState, "foundation-track", "ai")).toEqual(
      {
        "item-1": "completed",
      }
    );
    expect(
      getTrackCourseProgress(nextState, "foundation-track", "git")
    ).toEqual({
      "item-1": "in_progress",
    });
  });

  it("removes a course entry when an empty course progress payload is applied", () => {
    const withCourse = updateTrackCourseItemStatus(
      {},
      "foundation-track",
      "test",
      "intro",
      "completed"
    );
    const cleared = setTrackCourseProgress(
      withCourse,
      "foundation-track",
      "test",
      {}
    );

    expect(getTrackCourseProgress(cleared, "foundation-track", "test")).toEqual(
      {}
    );
    expect(cleared["foundation-track"]?.test).toBeUndefined();
  });
});
