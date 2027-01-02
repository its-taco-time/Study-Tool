# Study Tool

A personal, offline-first study tool for preparing for certification exams, starting with CompTIA A+ and then Network+.

## Content hierarchy

**Certification**:
A credential awarded once all of its Exams are passed, such as CompTIA A+ or Network+.
_Avoid_: Cert, course, track

**Exam**:
One separately sat test with its own exam code and objectives, such as A+ Core 1 (220-1201).
_Avoid_: Test, paper, module

**Domain**:
A weighted major topic area within an Exam, such as "Networking" in A+ Core 1.
_Avoid_: Section, chapter, category

**Objective**:
A numbered, specific skill or knowledge statement within a Domain, such as "1.2 Compare and contrast common networking hardware". The smallest unit that Questions are tagged against and progress is tracked against.
_Avoid_: Topic, sub-objective, learning outcome

**Question**:
A single item presented to the learner, tagged with the Objective it tests.
_Avoid_: Item, problem, card

**Interaction Type**:
The form in which a Question is answered: single-answer choice, multiple-answer choice, matching, ordering, hotspot, simulated terminal or simulated config form.
_Avoid_: Question format, widget

**Performance-Based Question**:
A scenario-driven Question made of one or more Tasks that simulates doing real work.
_Avoid_: PBQ (in prose), simulation, lab

**Task**:
One step of a Performance-Based Question, built on a single Interaction Type and made up of one or more Parts.
_Avoid_: Step, stage, sub-question

**Question Bank**:
The collection of Questions available offline.
_Avoid_: Question pool, database, deck

**Library**:
All the content the app holds: every Certification with its Exams, Domains and Objectives, and the Question Bank.
_Avoid_: Catalogue, curriculum, content store

## Study

**Practice**:
An untimed mode where the learner chooses which Exams, Domains or Objectives to study and gets feedback and an explanation after each Question.
_Avoid_: Quiz, drill, study mode

**Mock Exam**:
A timed mode that copies a real Exam's length, time limit and Domain weightings, giving no feedback until the end.
_Avoid_: Practice test, simulated exam, final

**Harder Question**:
A Question written to be harder than the real Exam. A Mock Exam can be limited to these. The progress graph draws them apart from all other Questions, which it calls standard.
_Avoid_: Hard mode, expert question

**Mark for Review**:
A reminder the learner sets on a Question during a Mock Exam to come back to it before submitting.
_Avoid_: Flag, bookmark

**Report**:
A note the learner attaches to a Question that seems wrong or unclear, so it can be fixed in the Question Bank.
_Avoid_: Flag, feedback, issue

**Mistake review**:
Practice on the missed Questions that are due. A Question is missed while its latest Attempt did not earn every Point, and is due three days after that Attempt.
_Avoid_: Spaced repetition, revision

**Weak spots**:
The three Objectives of an Exam with the lowest Mastery, among those attempted, below full Mastery and not shown as doing well on the Progress screen.
_Avoid_: Weaknesses, gaps

## Scoring

**Attempt**:
One record of the learner answering one Question: what was answered, the Points earned, and when, in which session and on which device. Attempts are never changed once recorded.
_Avoid_: Answer, response, result

**Part**:
One separately markable element of a Question, such as one pair in a matching Question. A single-answer choice Question has exactly one Part.
_Avoid_: Sub-question, item

**Point**:
The unit of score: one Point for each Part answered correctly. There are no fractional Points.
_Avoid_: Mark, credit

## Progress

**Mastery**:
The share of available Points earned across the learner's 10 most recent Attempts on an Objective's Questions. It rolls up to Domains and Exams by pooling: the Points from each Objective's 10 most recent Attempts are added together, so Domain weightings play no part.
_Avoid_: Accuracy, proficiency, score

**Coverage**:
The share of an Objective's Questions the learner has attempted at least once. It rolls up to Domains and Exams by pooling: Questions attempted ÷ all Questions in the Domain or Exam.
_Avoid_: Completion, progress
