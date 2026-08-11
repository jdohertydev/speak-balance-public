export const DEFAULT_DUPLICATE_WINDOW_MS = 1000;
export const DEFAULT_INACTIVITY_TIMEOUT_MS = 3000;
export const NON_SPEAKING_KEY = "NON_SPEAKING";
export const NON_SPEAKING_LABEL = "Non-speaking / unclear";

/**
 * Convert normalised Zoom active-speaker events into clean speaking segments.
 *
 * Zoom active-speaker events describe changes, not complete durations. This
 * helper sorts the events, removes near-duplicate events for the same speaker,
 * and closes each segment when a different active speaker appears. Long gaps
 * after the most recent event for a speaker are estimated as non-speaking /
 * unclear time using an inactivity timeout.
 *
 * @param {Array<{
 *   timestamp: number,
 *   participant_uuid?: string,
 *   participant_id?: string,
 *   screen_name?: string,
 *   event_type?: string,
 *   raw?: unknown
 * }>} events
 * @param {{
 *   meetingStartTimestamp?: number,
 *   meetingEndTimestamp?: number,
 *   duplicateWindowMs?: number,
 *   inactivityTimeoutMs?: number
 * }} [options]
 * @returns {Array<{
 *   speaker_key: string,
 *   participant_uuid: string,
 *   participant_id: string,
 *   screen_name: string,
 *   start_timestamp: number,
 *   end_timestamp: number,
 *   duration_ms: number
 * }>}
 */
export function normaliseZoomSpeakerEvents(events, options = {}) {
  if (!Array.isArray(events)) {
    throw new TypeError("normaliseZoomSpeakerEvents expects an array of events.");
  }

  const duplicateWindowMs =
    Number.isFinite(Number(options.duplicateWindowMs))
      ? Number(options.duplicateWindowMs)
      : DEFAULT_DUPLICATE_WINDOW_MS;
  const inactivityTimeoutMs =
    Number.isFinite(Number(options.inactivityTimeoutMs)) &&
    Number(options.inactivityTimeoutMs) > 0
      ? Number(options.inactivityTimeoutMs)
      : DEFAULT_INACTIVITY_TIMEOUT_MS;
  const meetingStartTimestamp = toNumberOrNull(options.meetingStartTimestamp);
  const meetingEndTimestamp = toNumberOrNull(options.meetingEndTimestamp);

  const sortedEvents = events
    .map(normaliseEvent)
    .sort((firstEvent, secondEvent) => firstEvent.timestamp - secondEvent.timestamp);
  const dedupedEvents = removeDuplicateSpeakerEvents(sortedEvents, duplicateWindowMs);

  if (dedupedEvents.length === 0) {
    if (
      meetingStartTimestamp !== null &&
      meetingEndTimestamp !== null &&
      meetingEndTimestamp > meetingStartTimestamp
    ) {
      return [createNonSpeakingSegment(meetingStartTimestamp, meetingEndTimestamp)];
    }

    return [];
  }

  const segments = [];
  let activeSegment = null;
  const firstEvent = dedupedEvents[0];

  // If the meeting began before the first active-speaker event, preserve that
  // gap as non-speaking / unclear rather than attributing it to the first user.
  if (
    meetingStartTimestamp !== null &&
    firstEvent.timestamp > meetingStartTimestamp
  ) {
    segments.push(createNonSpeakingSegment(meetingStartTimestamp, firstEvent.timestamp));
  }

  dedupedEvents.forEach((event) => {
    if (!activeSegment) {
      activeSegment = createOpenSegment(event);
      return;
    }

    // Close repeated events for the current active speaker do not create new
    // speaking segments. They extend the activity window used by the
    // inactivity timeout. If the same speaker reappears after a long gap, treat
    // that gap as non-speaking / unclear and start a fresh segment.
    if (event.speaker_key === activeSegment.speaker_key) {
      if (
        event.timestamp - activeSegment.last_seen_timestamp >
        inactivityTimeoutMs
      ) {
        segments.push(...closeSegmentWithTimeout(
          activeSegment,
          event.timestamp,
          inactivityTimeoutMs,
        ));
        activeSegment = createOpenSegment(event);
        return;
      }

      activeSegment.last_seen_timestamp = event.timestamp;
      return;
    }

    segments.push(...closeSegmentWithTimeout(
      activeSegment,
      event.timestamp,
      inactivityTimeoutMs,
    ));
    activeSegment = createOpenSegment(event);
  });

  if (activeSegment && meetingEndTimestamp !== null) {
    segments.push(...closeSegmentWithTimeout(
      activeSegment,
      meetingEndTimestamp,
      inactivityTimeoutMs,
    ));
  }

  return segments;
}

function removeDuplicateSpeakerEvents(events, duplicateWindowMs) {
  const dedupedEvents = [];

  events.forEach((event) => {
    const previousEvent = dedupedEvents[dedupedEvents.length - 1];

    if (
      previousEvent &&
      previousEvent.speaker_key === event.speaker_key &&
      event.timestamp - previousEvent.timestamp <= duplicateWindowMs
    ) {
      return;
    }

    dedupedEvents.push(event);
  });

  return dedupedEvents;
}

function normaliseEvent(event) {
  if (!event) {
    throw new TypeError("Event is missing.");
  }

  const timestamp = toNumberOrNull(event.timestamp);

  if (timestamp === null) {
    throw new TypeError(`Invalid timestamp value: ${event.timestamp}`);
  }

  const participantUuid = String(event.participant_uuid || "").trim();
  const participantId = String(event.participant_id || "").trim();
  const screenName = String(event.screen_name || "").trim();

  return {
    timestamp,
    speaker_key: participantUuid || participantId || screenName,
    participant_uuid: participantUuid,
    participant_id: participantId,
    screen_name: screenName || "Unknown participant",
  };
}

function createOpenSegment(event) {
  return {
    speaker_key: event.speaker_key,
    participant_uuid: event.participant_uuid,
    participant_id: event.participant_id,
    screen_name: event.screen_name,
    start_timestamp: event.timestamp,
    last_seen_timestamp: event.timestamp,
  };
}

function closeSegmentWithTimeout(segment, nextTimestamp, inactivityTimeoutMs) {
  const activeEndTimestamp = Math.min(
    nextTimestamp,
    segment.last_seen_timestamp + inactivityTimeoutMs,
  );
  const segments = [closeSegment(segment, activeEndTimestamp)];

  if (activeEndTimestamp < nextTimestamp) {
    segments.push(createNonSpeakingSegment(activeEndTimestamp, nextTimestamp));
  }

  return segments;
}

function closeSegment(segment, endTimestamp) {
  const safeEndTimestamp = Math.max(segment.start_timestamp, endTimestamp);
  const durationMs = safeEndTimestamp - segment.start_timestamp;

  return {
    speaker_key: segment.speaker_key,
    participant_uuid: segment.participant_uuid,
    participant_id: segment.participant_id,
    screen_name: segment.screen_name,
    start_timestamp: segment.start_timestamp,
    end_timestamp: safeEndTimestamp,
    duration_ms: durationMs,
  };
}

function createNonSpeakingSegment(startTimestamp, endTimestamp) {
  return {
    speaker_key: NON_SPEAKING_KEY,
    participant_uuid: "",
    participant_id: "",
    screen_name: NON_SPEAKING_LABEL,
    start_timestamp: startTimestamp,
    end_timestamp: endTimestamp,
    duration_ms: endTimestamp - startTimestamp,
  };
}

function toNumberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
