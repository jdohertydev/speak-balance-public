import zoomSdk from "@zoom/appssdk";

const ACTIVE_SPEAKER_CAPABILITY = "onActiveSpeakerChange";
const REQUESTED_CAPABILITIES = [ACTIVE_SPEAKER_CAPABILITY];

/**
 * Prepare Zoom active-speaker event logging for the manual SDK spike.
 *
 * This function is intentionally not called by the sample-data frontend demo.
 * It should only be invoked from a Zoom App context during manual testing.
 *
 * @param {{
 *   onEvent?: (event: {
 *     timestamp: number,
 *     participant_uuid: string,
 *     participant_id: string,
 *     screen_name: string,
 *     event_type: string
 *   }) => void,
 *   logger?: Pick<Console, "info" | "warn" | "error">
 * }} options
 * @returns {Promise<{
 *   configured: boolean,
 *   configResponse?: unknown,
 *   reason?: string,
 *   sdkDiagnostics?: {
 *     requestedCapabilities: string[],
 *     onActiveSpeakerChangeRegistered: boolean,
 *     registrationErrorMessage: string
 *   }
 * }>}
 */
export async function setupZoomActiveSpeakerListener(options = {}) {
  const {
    onEvent,
    logger = console,
  } = options;
  const sdkDiagnostics = {
    requestedCapabilities: REQUESTED_CAPABILITIES,
    onActiveSpeakerChangeRegistered: false,
    registrationErrorMessage: "",
  };

  if (typeof window === "undefined") {
    return {
      configured: false,
      reason: "Zoom App SDK listener can only be configured in a browser context.",
      sdkDiagnostics,
    };
  }

  if (!zoomSdk || typeof zoomSdk.config !== "function") {
    return {
      configured: false,
      reason: "Zoom App SDK is not available.",
      sdkDiagnostics,
    };
  }

  try {
    logger.info(
      "[SpeakBalance Zoom spike] Requesting Zoom SDK capabilities.",
      REQUESTED_CAPABILITIES,
    );

    const configResponse = await zoomSdk.config({
      capabilities: REQUESTED_CAPABILITIES,
    });

    logger.info("[SpeakBalance Zoom spike] Zoom SDK configured.");

    try {
      logger.info(
        "[SpeakBalance Zoom spike] Registering onActiveSpeakerChange handler.",
      );
      zoomSdk.onActiveSpeakerChange((event) => {
        const normalisedEvents = normaliseActiveSpeakerChangeEvent(event);

        if (normalisedEvents.length === 0) {
          logger.warn(
            "[SpeakBalance Zoom spike] Active-speaker event contained no users.",
          );
          return;
        }

        normalisedEvents.forEach((normalisedEvent) => {
          logger.info(
            "[SpeakBalance Zoom spike] Active speaker changed.",
            {
              event_type: normalisedEvent.event_type,
              screen_name: normalisedEvent.screen_name,
              timestamp: normalisedEvent.timestamp,
            },
          );

          if (typeof onEvent === "function") {
            onEvent(normalisedEvent);
          }
        });
      });
      sdkDiagnostics.onActiveSpeakerChangeRegistered = true;
      logger.info(
        "[SpeakBalance Zoom spike] onActiveSpeakerChange handler registered.",
      );
    } catch (error) {
      const message = normaliseErrorMessage(error);

      sdkDiagnostics.registrationErrorMessage = message;
      logger.error(
        "[SpeakBalance Zoom spike] Failed to register onActiveSpeakerChange handler.",
        error,
      );
    }

    logger.info("[SpeakBalance Zoom spike] Zoom active-speaker listener registered.");

    return {
      configured: true,
      configResponse,
      sdkDiagnostics,
    };
  } catch (error) {
    const message = normaliseErrorMessage(error);

    sdkDiagnostics.registrationErrorMessage = appendDiagnosticMessage(
      sdkDiagnostics.registrationErrorMessage,
      message,
    );
    logger.error(
      "[SpeakBalance Zoom spike] Failed to configure Zoom active-speaker listener.",
      error,
    );

    return {
      configured: false,
      reason: message,
      sdkDiagnostics,
    };
  }
}

export function normaliseActiveSpeakerChangeEvent(event) {
  const eventTimestamp = toNumberOrNull(event?.timestamp);
  const users = Array.isArray(event?.users) ? event.users : [];

  return users.map((user) => {
    const userTimestamp = toNumberOrNull(user?.timestamp);

    return {
      timestamp: userTimestamp ?? eventTimestamp ?? Date.now(),
      participant_uuid: String(user?.participantUUID || ""),
      participant_id: String(user?.participantId || ""),
      screen_name: String(user?.screenName || "Unknown participant"),
      event_type: ACTIVE_SPEAKER_CAPABILITY,
    };
  });
}

function toNumberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function appendDiagnosticMessage(currentMessage, nextMessage) {
  if (!currentMessage) {
    return nextMessage;
  }

  return `${currentMessage} ${nextMessage}`;
}

function normaliseErrorMessage(error) {
  return error instanceof Error ? error.message : "Unknown Zoom SDK error.";
}
