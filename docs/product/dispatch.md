# Dispatch board

The dispatcher's memory between ticks. Only the dispatcher agent edits this file. Lanes, owners and rules are in [team.md](team.md).

Status: **Not started.** The trigger is session-only: if the dispatcher's session ends, the loop ends.

## Trigger

| Field | Value |
| --- | --- |
| Heartbeat id | |
| Interval | |
| Created | |
| Last tick | |
| Next tick | |
| Quiet ticks in a row | 0 |

## Lanes

| Lane | State | Item | Worker id | Started | Files held |
| --- | --- | --- | --- | --- | --- |
| app | Idle | | | | |
| quality | Idle | | | | |
| marketing | Idle | | | | |
| reviewer | Idle | | | | |

Not assigned to anyone:

## Shared-file lock

| File | Held by | Since |
| --- | --- | --- |

## Waiting on the git owner

| Item | Files | Commit message sent | Committed |
| --- | --- | --- | --- |

## Decisions in force

Decisions relayed from the owner that change what the lanes may do. Link the `D-###`.

## Needs the owner

| Item | What's needed | Recommendation | Default if no answer |
| --- | --- | --- | --- |

## Requests to other sessions

| To | Request | Sent | Answer |
| --- | --- | --- | --- |

## Peer sessions

Session names and what each one does. Names change; confirm with `ListAgents`.

## Tick log

Newest first, one line per tick that changed something.
