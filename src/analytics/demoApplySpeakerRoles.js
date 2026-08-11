import { normaliseZoomSpeakerEvents } from "./normaliseZoomSpeakerEvents.js";
import { summariseSpeakerSegments } from "./summariseSpeakerSegments.js";
import { applySpeakerRoles } from "./applySpeakerRoles.js";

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

const roleMap = {
  "demo-teacher-key": "teacher",
  "student-a-key": "student",
  "student-b-key": "student",
  "student-c-key": "student",
};

const cleanSegments = normaliseZoomSpeakerEvents(rawEvents, {
  meetingStartTimestamp: 500,
  meetingEndTimestamp: 5600,
  duplicateWindowMs: 1000,
});
const speakerSummary = summariseSpeakerSegments(cleanSegments);
const roleSummary = applySpeakerRoles(speakerSummary, roleMap);

console.log("Individual speakers with roles");
console.table(
  roleSummary.speakers.map((speaker) => ({
    screen_name: speaker.screen_name,
    role: speaker.role,
    duration_seconds: speaker.duration_seconds,
    percentage_of_total: speaker.percentage_of_total,
  })),
);

console.log("\nRole totals");
console.table(
  roleSummary.role_totals.map((roleTotal) => ({
    role: roleTotal.role,
    duration_seconds: roleTotal.duration_seconds,
    percentage_of_total: roleTotal.percentage_of_total,
  })),
);

function createZoomEvent(timestamp, participantUuid, participantId, screenName) {
  return {
    timestamp,
    participant_uuid: participantUuid,
    participant_id: participantId,
    screen_name: screenName,
    event_type: "onActiveSpeakerChange",
  };
}
