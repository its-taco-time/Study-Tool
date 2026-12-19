# Local-first storage with an append-only Attempt log

The app must work fully offline on PC and Android, and accounts and automatic sync are planned for later. So all learner data lives on the device. Every Attempt is recorded once and never changed, and Mastery and Coverage are always worked out from the Attempts rather than stored. Every record gets a globally unique ID from day one. When sync arrives, merging two devices' histories means combining two lists, with no data migration and no conflict resolution.

## Considered Options

- **Store running scores per Objective**: simpler at first, but two devices' totals can't be merged without losing information.
- **Server-backed storage from the start**: breaks the offline requirement, and needs accounts before they are wanted.
