# SpeakBalance Case Study

## Summary

SpeakBalance investigated whether online language teachers could get useful
participation feedback without recording or transcribing lessons.

The prototype followed this path:

Problem -> hypothesis -> prototype -> real Zoom testing -> technical limitation
discovered -> alternatives investigated -> decision not to overbuild.

## Problem

Teacher Talk Time and Student Talk Time are useful reflection points in language
teaching. In live classes, however, the balance is hard to measure objectively.
Traditional measurement often requires manual observation, audio processing, or
transcription.

## Hypothesis

Zoom active-speaker metadata might provide enough signal to estimate
participation balance while avoiding lesson-content capture.

## Prototype

The prototype used React, Vite, JavaScript, and the Zoom Apps SDK. It included:

- sample speaker-event analytics
- a Zoom active-speaker listener
- event normalisation
- duplicate-event handling
- speaking-segment generation
- teacher/student role mapping
- estimated participation summaries
- text report generation

## Testing

The Zoom integration was tested inside real Zoom desktop meetings. The tests
confirmed that active-speaker events could fire and identify participants, and
that speaker handovers could be detected.

The tests also showed that raw active-speaker events were noisy and incomplete
for exact timing.

## Finding

The blocker was not the app integration. The integration worked.

The blocker was the quality and granularity of the available metadata for the
intended exact-duration use case. Zoom active-speaker events were useful for
identifying active participants and rough speaker changes, but not reliable
enough for stopwatch-style speaking-duration measurement.

## Outcome

SpeakBalance remains a portfolio feasibility prototype. The strongest truthful
framing is estimated participation analytics, not production talk-time
measurement.
