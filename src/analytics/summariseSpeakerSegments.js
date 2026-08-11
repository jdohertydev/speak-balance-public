/**
 * Summarise clean speaking segments into total duration by speaker.
 *
 * The segment normalisation step decides where speaking intervals begin and
 * end. This helper only aggregates those intervals by speaker_key and calculates
 * percentages against the total analysed duration.
 *
 * @param {Array<{
 *   speaker_key: string,
 *   participant_uuid?: string,
 *   participant_id?: string,
 *   screen_name?: string,
 *   start_timestamp: number,
 *   end_timestamp: number,
 *   duration_ms: number
 * }>} segments
 * @returns {{
 *   total_duration_ms: number,
 *   speakers: Array<{
 *     speaker_key: string,
 *     participant_uuid: string,
 *     participant_id: string,
 *     screen_name: string,
 *     duration_ms: number,
 *     duration_seconds: number,
 *     percentage_of_total: number
 *   }>
 * }}
 */
export function summariseSpeakerSegments(segments) {
  if (!Array.isArray(segments)) {
    throw new TypeError("summariseSpeakerSegments expects an array of segments.");
  }

  const totalsBySpeaker = new Map();
  let totalDurationMs = 0;

  segments.forEach((segment) => {
    const speakerKey = String(segment?.speaker_key || "").trim();
    const durationMs = Number(segment?.duration_ms);

    if (!speakerKey) {
      throw new TypeError("Segment is missing speaker_key.");
    }

    if (!Number.isFinite(durationMs)) {
      throw new TypeError(`Invalid duration_ms value: ${segment?.duration_ms}`);
    }

    totalDurationMs += durationMs;

    // The first segment for a speaker carries the display metadata used in the
    // summary. Later segments only add duration, so renamed speakers are not
    // allowed to churn the report label mid-summary.
    if (!totalsBySpeaker.has(speakerKey)) {
      totalsBySpeaker.set(speakerKey, {
        speaker_key: speakerKey,
        participant_uuid: String(segment.participant_uuid || ""),
        participant_id: String(segment.participant_id || ""),
        screen_name: String(segment.screen_name || ""),
        duration_ms: 0,
      });
    }

    const summary = totalsBySpeaker.get(speakerKey);
    summary.duration_ms += durationMs;
  });

  const speakers = Array.from(totalsBySpeaker.values())
    .map((summary) => ({
      ...summary,
      duration_seconds: summary.duration_ms / 1000,
      percentage_of_total: calculatePercentage(summary.duration_ms, totalDurationMs),
    }))
    .sort((firstSpeaker, secondSpeaker) => (
      secondSpeaker.duration_ms - firstSpeaker.duration_ms
    ));

  return {
    total_duration_ms: totalDurationMs,
    speakers,
  };
}

function calculatePercentage(durationMs, totalDurationMs) {
  if (!totalDurationMs) {
    return 0;
  }

  return Math.round((durationMs / totalDurationMs) * 1000) / 10;
}
