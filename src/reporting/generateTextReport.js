const NON_SPEAKING_LABEL = "Non-speaking / unclear";
const TEACHER_LABEL = "Teacher";

/**
 * Generate a readable plain text SpeakBalance report from calculated durations.
 *
 * Role mapping is intentionally simple for the prototype:
 * - "Teacher" is teacher talk time.
 * - Speakers starting with "Student" are student talk time.
 * - "None" or "Non-speaking / unclear" is non-speaking / unclear time.
 *
 * @param {{
 *   totalSeconds: number,
 *   speakers: Array<{ speaker: string, seconds: number, percentage: number }>
 * }} durationResults
 * @param {{ generatedAt?: Date }} [options]
 * @returns {string}
 */
export function generateTextReport(durationResults, options = {}) {
  if (!durationResults || !Array.isArray(durationResults.speakers)) {
    throw new TypeError("generateTextReport expects calculated duration results.");
  }

  const generatedAt = options.generatedAt || new Date();
  const totalSeconds = Number(durationResults.totalSeconds) || 0;
  const grouped = groupByRole(durationResults.speakers);
  const detectedSpeakingSeconds = grouped.teacher.seconds + grouped.studentsTotal.seconds;

  const lines = [
    "SpeakBalance Participation Report",
    "=================================",
    "",
    `Generated: ${generatedAt.toISOString()}`,
    `Total lesson duration: ${formatDuration(totalSeconds)}`,
    "",
    "Overall breakdown",
    "-----------------",
    formatMetric("Teacher talk time", grouped.teacher.seconds, totalSeconds),
    formatMetric("Total student talk time", grouped.studentsTotal.seconds, totalSeconds),
    formatMetric("Non-speaking / unclear time", grouped.nonSpeaking.seconds, totalSeconds),
    "",
    "Individual student talk time",
    "----------------------------",
    ...formatStudentLines(grouped.students, totalSeconds),
    "",
    "Detected-speaking-time-only breakdown",
    "-------------------------------------",
    `Detected speaking duration: ${formatDuration(detectedSpeakingSeconds)}`,
    formatMetric("Teacher", grouped.teacher.seconds, detectedSpeakingSeconds),
    ...formatStudentLines(grouped.students, detectedSpeakingSeconds),
    "",
    "Privacy note",
    "------------",
    "This report is based on speaker timing metadata only. It does not require audio recordings, video recordings, transcripts, chat messages, or analysis of lesson content.",
  ];

  return `${lines.join("\n")}\n`;
}

function groupByRole(speakers) {
  const grouped = {
    teacher: { seconds: 0 },
    students: [],
    studentsTotal: { seconds: 0 },
    nonSpeaking: { seconds: 0 },
  };

  speakers.forEach((entry) => {
    const speaker = String(entry.speaker || "").trim();
    const seconds = Number(entry.seconds) || 0;

    if (speaker === TEACHER_LABEL) {
      grouped.teacher.seconds += seconds;
      return;
    }

    if (speaker.startsWith("Student")) {
      grouped.students.push({ speaker, seconds });
      grouped.studentsTotal.seconds += seconds;
      return;
    }

    if (speaker === "None" || speaker === NON_SPEAKING_LABEL) {
      grouped.nonSpeaking.seconds += seconds;
    }
  });

  grouped.students.sort((a, b) => a.speaker.localeCompare(b.speaker));

  return grouped;
}

function formatStudentLines(students, denominatorSeconds) {
  if (students.length === 0) {
    return ["No student speaking time detected."];
  }

  return students.map((student) =>
    formatMetric(student.speaker, student.seconds, denominatorSeconds),
  );
}

function formatMetric(label, seconds, denominatorSeconds) {
  return `${label}: ${formatDuration(seconds)} (${formatPercentage(seconds, denominatorSeconds)}%)`;
}

function formatDuration(seconds) {
  const totalSeconds = Math.round(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;

  return `${minutes}m ${remainingSeconds}s`;
}

function formatPercentage(seconds, denominatorSeconds) {
  if (!denominatorSeconds) {
    return "0.0";
  }

  return ((seconds / denominatorSeconds) * 100).toFixed(1);
}
