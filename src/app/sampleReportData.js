import sampleEventsCsv from "../../sample-data/sample-speaker-events.csv?raw";

const NON_SPEAKING_LABEL = "Non-speaking / unclear";
const END_MARKER = "END";

const sampleEvents = parseSpeakerEventsCsv(sampleEventsCsv);
const durationResults = calculateDurations(sampleEvents);
const groupedResults = groupByRole(durationResults.speakers);
const detectedSpeakingSeconds =
  groupedResults.teacher.seconds + groupedResults.studentsTotal.seconds;

export const sampleReport = {
  generatedLabel: new Date().toLocaleString(),
  totalDurationLabel: formatDuration(durationResults.totalSeconds),
  wholeLesson: [
    createMetric(
      "Teacher talk time",
      groupedResults.teacher.seconds,
      durationResults.totalSeconds,
      "teacher",
    ),
    createMetric(
      "Total student talk time",
      groupedResults.studentsTotal.seconds,
      durationResults.totalSeconds,
      "student",
    ),
    createMetric(
      "Non-speaking / unclear time",
      groupedResults.nonSpeaking.seconds,
      durationResults.totalSeconds,
      "unclear",
    ),
  ],
  students: groupedResults.students.map((student) =>
    createParticipant(student.speaker, student.seconds, durationResults.totalSeconds),
  ),
  detectedSpeaking: [
    createMetric("Teacher", groupedResults.teacher.seconds, detectedSpeakingSeconds, "teacher"),
    createMetric("Students", groupedResults.studentsTotal.seconds, detectedSpeakingSeconds, "student"),
  ],
};

function parseSpeakerEventsCsv(csvText) {
  const rows = csvText.trim().split(/\r?\n/);
  const [headerLine, ...dataLines] = rows;
  const headers = headerLine.split(",");

  return dataLines.map((line) => {
    const values = line.split(",");
    const event = {};

    headers.forEach((header, index) => {
      event[header] = values[index];
    });

    return event;
  });
}

function calculateDurations(events) {
  const totalsBySpeaker = new Map();
  let totalSeconds = 0;

  for (let index = 0; index < events.length - 1; index += 1) {
    const currentEvent = events[index];
    const nextEvent = events[index + 1];

    if (currentEvent.speaker === END_MARKER) {
      break;
    }

    const duration = Number(nextEvent.time_seconds) - Number(currentEvent.time_seconds);
    const speakerLabel =
      currentEvent.speaker === "None" ? NON_SPEAKING_LABEL : currentEvent.speaker;

    totalsBySpeaker.set(
      speakerLabel,
      (totalsBySpeaker.get(speakerLabel) || 0) + duration,
    );
    totalSeconds += duration;
  }

  return {
    totalSeconds,
    speakers: Array.from(totalsBySpeaker.entries()).map(([speaker, seconds]) => ({
      speaker,
      seconds,
    })),
  };
}

function groupByRole(speakers) {
  const grouped = {
    teacher: { seconds: 0 },
    students: [],
    studentsTotal: { seconds: 0 },
    nonSpeaking: { seconds: 0 },
  };

  speakers.forEach((entry) => {
    if (entry.speaker === "Teacher") {
      grouped.teacher.seconds += entry.seconds;
      return;
    }

    if (entry.speaker.startsWith("Student")) {
      grouped.students.push(entry);
      grouped.studentsTotal.seconds += entry.seconds;
      return;
    }

    if (entry.speaker === NON_SPEAKING_LABEL) {
      grouped.nonSpeaking.seconds += entry.seconds;
    }
  });

  grouped.students.sort((a, b) => a.speaker.localeCompare(b.speaker));

  return grouped;
}

function createMetric(label, seconds, denominatorSeconds, kind) {
  const percentage = calculatePercentage(seconds, denominatorSeconds);

  return {
    label,
    seconds,
    kind,
    percentage,
    durationLabel: formatDuration(seconds),
    percentageLabel: `${percentage.toFixed(1)}%`,
  };
}

function createParticipant(name, seconds, denominatorSeconds) {
  const percentage = calculatePercentage(seconds, denominatorSeconds);

  return {
    name,
    seconds,
    durationLabel: formatDuration(seconds),
    percentageLabel: `${percentage.toFixed(1)}%`,
  };
}

function calculatePercentage(seconds, denominatorSeconds) {
  if (!denominatorSeconds) {
    return 0;
  }

  return (seconds / denominatorSeconds) * 100;
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}m ${remainingSeconds}s`;
}
