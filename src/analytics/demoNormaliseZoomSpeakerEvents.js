import { normaliseZoomSpeakerEvents } from "./normaliseZoomSpeakerEvents.js";

const rawEvents = [
  createZoomEvent(1000, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(1250, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(1600, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(2600, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(9000, "student-a-key", "student-a-local", "Student A"),
  createZoomEvent(9800, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(10600, "student-b-key", "student-b-local", "Student B"),
  createZoomEvent(11400, "student-c-key", "student-c-local", "Student C"),
];

const cleanSegments = normaliseZoomSpeakerEvents(rawEvents, {
  meetingStartTimestamp: 500,
  meetingEndTimestamp: 12400,
  duplicateWindowMs: 1000,
  inactivityTimeoutMs: 3000,
});

console.log("Synthetic Zoom-style active-speaker events");
console.table(rawEvents);

console.log("\nClean speaking segments");
console.table(cleanSegments);

console.log("\nReadable segment summary");
cleanSegments.forEach((segment) => {
  console.log(
    `${segment.screen_name}: ${segment.start_timestamp}ms -> ${segment.end_timestamp}ms (${segment.duration_ms}ms)`,
  );
});

console.log(
  "\nTimeout check: Demo Teacher is last seen at 2600ms, so with a 3000ms inactivity timeout Demo Teacher is counted until 5600ms. The remaining 5600ms -> 9000ms gap is Non-speaking / unclear.",
);

const sameSpeakerLongGapEvents = [
  createZoomEvent(0, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(1000, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(2000, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(13000, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
];

const sameSpeakerLongGapSegments = normaliseZoomSpeakerEvents(
  sameSpeakerLongGapEvents,
  {
    meetingStartTimestamp: 0,
    meetingEndTimestamp: 16000,
    inactivityTimeoutMs: 3000,
  },
);

console.log("\nSame-speaker long-gap test");
console.log(
  "This mirrors the live Zoom issue: one speaker talks, goes silent, then the same speaker talks again.",
);
sameSpeakerLongGapSegments.forEach((segment) => {
  console.log(
    `${segment.screen_name}: ${segment.start_timestamp}ms -> ${segment.end_timestamp}ms (${segment.duration_ms}ms)`,
  );
});

function createZoomEvent(timestamp, participantUuid, participantId, screenName) {
  return {
    timestamp,
    participant_uuid: participantUuid,
    participant_id: participantId,
    screen_name: screenName,
    event_type: "onActiveSpeakerChange",
  };
}
