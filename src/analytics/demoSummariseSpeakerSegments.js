import { normaliseZoomSpeakerEvents } from "./normaliseZoomSpeakerEvents.js";
import { summariseSpeakerSegments } from "./summariseSpeakerSegments.js";

const rawEvents = [
  createZoomEvent(1000, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(1250, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(1600, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(1900, "student-a-key", "student-a-local", "Student A"),
  createZoomEvent(2300, "demo-teacher-key", "demo-teacher-local", "Demo Teacher"),
  createZoomEvent(3100, "student-b-key", "student-b-local", "Student B"),
  createZoomEvent(3900, "student-c-key", "student-c-local", "Student C"),
  createZoomEvent(4700, "student-b-key", "student-b-local", "Student B"),
];

const cleanSegments = normaliseZoomSpeakerEvents(rawEvents, {
  meetingStartTimestamp: 500,
  meetingEndTimestamp: 5600,
  duplicateWindowMs: 1000,
});
const summary = summariseSpeakerSegments(cleanSegments);

console.log("Speaker duration summary");
console.table(summary.speakers);

console.log("\nReadable report-style summary");
console.log(`Total analysed duration: ${summary.total_duration_ms / 1000}s`);
summary.speakers.forEach((speaker) => {
  console.log(
    `${speaker.screen_name}: ${speaker.duration_seconds}s (${speaker.percentage_of_total}%)`,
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
