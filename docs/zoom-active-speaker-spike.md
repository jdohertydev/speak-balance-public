# Zoom Active-Speaker Spike

## Goal

Test whether a Zoom App could capture active-speaker metadata during a live
online lesson.

## SDK Path Tested

The working integration used the Zoom Apps SDK event:

```js
onActiveSpeakerChange
```

The listener requested that capability, registered a handler, and normalised
incoming active-speaker events into the prototype analytics shape.

## What Worked

Real Zoom desktop testing confirmed that `onActiveSpeakerChange` could identify
active participants and provide event timing plus participant metadata. This was
enough to demonstrate a metadata-only capture path.

## What Needed Cleaning

Incoming active-speaker data was not report-ready. The prototype needed to:

- sort event timestamps
- preserve a stable internal participant key
- collapse close duplicate events from the same speaker
- preserve genuine speaker changes
- convert event sequences into estimated segments

## What Did Not Work For Exact Timing

The available event stream did not reliably describe when a speaker stopped
speaking or when silence began. Same-speaker refresh events could be sparse
during continuous speech.

That meant the app could estimate participation balance, but it could not make a
truthful exact-duration claim.

## Additional Event Paths

Additional Zoom SDK event paths were investigated, including events related to
the current user's active-speaker state and incoming participant audio changes.
They did not provide a reliable replacement for complete start/stop speech
timing in this implementation.
