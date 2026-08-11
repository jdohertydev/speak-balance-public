const NON_SPEAKING_KEY = "NON_SPEAKING";
const NON_SPEAKING_ROLE = "non-speaking";
const UNKNOWN_ROLE = "unknown";
const ROLE_SORT_ORDER = ["teacher", "student", NON_SPEAKING_ROLE, UNKNOWN_ROLE];

/**
 * Apply teacher/student/non-speaking roles to speaker duration summaries.
 *
 * Role mapping is kept separate from speaker detection so the analytics can
 * stay privacy-conscious: Zoom metadata identifies speakers, while this step
 * only applies a user-provided class role to each speaker_key.
 *
 * @param {{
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
 * }} summary
 * @param {Record<string, string>} roleMap
 * @returns {{
 *   total_duration_ms: number,
 *   speakers: Array<{
 *     speaker_key: string,
 *     participant_uuid: string,
 *     participant_id: string,
 *     screen_name: string,
 *     duration_ms: number,
 *     duration_seconds: number,
 *     percentage_of_total: number,
 *     role: string
 *   }>,
 *   role_totals: Array<{
 *     role: string,
 *     duration_ms: number,
 *     duration_seconds: number,
 *     percentage_of_total: number
 *   }>
 * }}
 */
export function applySpeakerRoles(summary, roleMap = {}) {
  if (!summary || !Array.isArray(summary.speakers)) {
    throw new TypeError("applySpeakerRoles expects a speaker summary object.");
  }

  const totalDurationMs = Number(summary.total_duration_ms) || 0;
  const roleTotalsByRole = new Map();

  const speakers = summary.speakers.map((speaker) => {
    const speakerKey = String(speaker.speaker_key || "");
    const role = getSpeakerRole(speakerKey, roleMap);
    const durationMs = Number(speaker.duration_ms) || 0;

    roleTotalsByRole.set(role, (roleTotalsByRole.get(role) || 0) + durationMs);

    // Return a fresh speaker object so callers can keep the unannotated summary
    // around for debugging or alternate role mappings.
    return {
      ...speaker,
      role,
    };
  });

  const role_totals = Array.from(roleTotalsByRole.entries())
    .map(([role, durationMs]) => ({
      role,
      duration_ms: durationMs,
      duration_seconds: durationMs / 1000,
      percentage_of_total: calculatePercentage(durationMs, totalDurationMs),
    }))
    .sort(compareRoles);

  return {
    total_duration_ms: totalDurationMs,
    speakers,
    role_totals,
  };
}

function getSpeakerRole(speakerKey, roleMap) {
  if (speakerKey === NON_SPEAKING_KEY) {
    return NON_SPEAKING_ROLE;
  }

  return roleMap[speakerKey] || UNKNOWN_ROLE;
}

function compareRoles(firstRoleTotal, secondRoleTotal) {
  return (
    getRoleSortIndex(firstRoleTotal.role) - getRoleSortIndex(secondRoleTotal.role)
  );
}

function getRoleSortIndex(role) {
  const index = ROLE_SORT_ORDER.indexOf(role);
  return index === -1 ? ROLE_SORT_ORDER.length : index;
}

function calculatePercentage(durationMs, totalDurationMs) {
  if (!totalDurationMs) {
    return 0;
  }

  return Math.round((durationMs / totalDurationMs) * 1000) / 10;
}
