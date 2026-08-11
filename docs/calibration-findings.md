# Calibration Findings

## Purpose

Calibration tests checked whether Zoom active-speaker events could support
accurate speaking-duration analytics.

## Tests

The prototype was tested with patterns such as:

- silence baseline
- short speech followed by silence
- continuous teacher speech
- teacher-to-student-to-teacher handover
- repeated same-speaker events

## Findings

Silence could produce no active-speaker events. Short speech followed by silence
could produce active-speaker events at the start without a reliable stop signal.
Continuous same-speaker speech could have long gaps between repeated events.
Speaker handovers were more useful than same-speaker refresh timing.

## Interpretation

Timeout logic can prevent long gaps from being fully attributed to the previous
speaker, but it estimates unclear time rather than measuring silence exactly.

The useful output is broad active-speaker balance. It is not exact
second-by-second Teacher Talk Time or Student Talk Time.

## Edge Cases

Any future version would need more validation around:

- long silent reading or writing tasks
- overlapping speech
- quiet microphones
- background noise
- rapid backchannels
- more than two participants
