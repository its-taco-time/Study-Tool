# Hand-written Question Bank, no question generation in the app

Questions are written ahead of time as schema-checked JSON files in the repo, one file per Objective, and shipped with the app. The app does not generate questions with an AI model. It would need paid API access that isn't available, and offline use is the main requirement. The repo is the single source of truth for the Question Bank. Problems found while studying come back as Reports and are fixed in the repo.

## Considered Options

- **Generating questions in the app when online, with the learner approving them into the bank**: dropped because of API cost. Approved questions would also have lived only on one device, splitting the source of truth.
