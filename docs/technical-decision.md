# Technical Decision

## Decision

Stop SpeakBalance at the technical feasibility prototype stage.

## Why

The experiment did not stop because the application failed to integrate with
Zoom. The Zoom Apps SDK integration worked, and `onActiveSpeakerChange` provided
useful active-participant metadata.

The blocker was the quality and granularity of the available metadata for the
intended exact-duration use case.

Zoom active-speaker metadata could identify who Zoom considered active and could
show speaker changes. It did not provide a sufficiently reliable signal for
exact speech start, exact speech stop, or silence timing in this implementation.

## Alternatives Investigated

The prototype added event cleaning, duplicate handling, segmentation, role
mapping, inactivity-timeout estimation, estimate-quality diagnostics, and model
comparison. Additional Zoom SDK event paths were also investigated.

Those alternatives improved the ability to create estimated participation
analytics, but they did not remove the core measurement limitation.

## Product Judgement

Continuing to build backend infrastructure, authentication, persistent storage,
deployment, payments, or school-level workflows would have meant building a
larger product around an unreliable core measurement assumption.

Stopping was the better technical and product decision.

## Final Framing

SpeakBalance demonstrates:

- privacy-conscious product thinking
- a real Zoom SDK technical spike
- event-driven analytics logic
- calibration against real platform behaviour
- disciplined scope control

It should not be presented as production-ready software or exact talk-time
measurement.
