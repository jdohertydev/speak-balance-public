const NON_SPEAKING_LABEL = "Non-speaking / unclear";
const NONE_MARKER = "None";
const END_MARKER = "END";

/**
 * Convert speaker-change events into speaking durations.
 *
 * Each event marks who is active from its timestamp until the next event.
 * The special speaker value "None" is counted as non-speaking / unclear time.
 * The special speaker value "END" only marks the end of the session.
 *
 * @param {Array<{ time_seconds: number|string, speaker: string }>} events
 * @returns {{
 *   totalSeconds: number,
 *   speakers: Array<{ speaker: string, seconds: number, percentage: number }>
 * }}
 */
export function calculateDurations(events) {
  if (!Array.isArray(events)) {
    throw new TypeError("calculateDurations expects an array of events.");
  }

  const totalsBySpeaker = new Map();
  let totalSeconds = 0;

  for (let index = 0; index < events.length - 1; index += 1) {
    const currentEvent = normaliseEvent(events[index]);
    const nextEvent = normaliseEvent(events[index + 1]);

    if (currentEvent.speaker === END_MARKER) {
      break;
    }

    const duration = nextEvent.time_seconds - currentEvent.time_seconds;

    if (duration < 0) {
      throw new Error("Events must be ordered by ascending time_seconds.");
    }

    const speakerLabel =
      currentEvent.speaker === NONE_MARKER
        ? NON_SPEAKING_LABEL
        : currentEvent.speaker;

    totalsBySpeaker.set(
      speakerLabel,
      (totalsBySpeaker.get(speakerLabel) || 0) + duration,
    );

    totalSeconds += duration;

    if (nextEvent.speaker === END_MARKER) {
      break;
    }
  }

  const speakers = Array.from(totalsBySpeaker.entries()).map(
    ([speaker, seconds]) => ({
      speaker,
      seconds,
      percentage: totalSeconds === 0 ? 0 : roundToOneDecimal((seconds / totalSeconds) * 100),
    }),
  );

  return {
    totalSeconds,
    speakers,
  };
}

function normaliseEvent(event) {
  if (!event) {
    throw new TypeError("Event is missing.");
  }

  const timeSeconds = Number(event.time_seconds);

  if (!Number.isFinite(timeSeconds)) {
    throw new TypeError(`Invalid time_seconds value: ${event.time_seconds}`);
  }

  return {
    time_seconds: timeSeconds,
    speaker: String(event.speaker || "").trim(),
  };
}

function roundToOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

export { NON_SPEAKING_LABEL };
