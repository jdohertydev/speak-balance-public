# Privacy By Design

SpeakBalance was designed around a metadata-first privacy boundary.

## Data Avoided

The prototype does not use:

- audio recording
- video recording
- transcripts
- chat messages
- lesson materials
- microphone access
- backend storage
- database persistence
- lesson-content analysis

## Data Used

The prototype may process:

- participant display name
- in-session participant metadata needed for event identity
- active-speaker event time
- estimated segment duration
- Teacher / Student / Unknown role mapping

## Design Implications

Participant metadata is still personal data in many contexts. A production
version would need clear consent, data minimisation, retention rules, and
teacher/student disclosure.

This prototype should be described as privacy-conscious rather than privacy-free.
Its main privacy decision is avoiding lesson-content capture.
