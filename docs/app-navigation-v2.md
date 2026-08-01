# Personal AI Fitness App V2 - Initial Page Structure

## Design goals

The app should feel practical and fast.
Daily actions must be easy to reach.

Priority:

1. today’s plan
2. quick logging
3. food logging
4. running
5. body metrics
6. weekly trend review
7. settings and AI config

## Top-level navigation

Recommended bottom tabs:

- Home
- Plan
- Running
- Logs
- Me

Alternative naming:

- Home / Today / Run / Records / Settings

Preferred for V2:

- Home
- Plan
- Run
- Logs
- Me

---

## 1. Home tab

Purpose:
Daily command center.

Main content:

- greeting and date
- today’s training focus
- today’s calorie target
- today’s water target
- current progress cards:
  - workout completion
  - calories consumed
  - water consumed
  - latest weight if available
- shortcuts:
  - log meal
  - add water
  - log weight
  - start run
  - mark workout complete
- alert cards:
  - AI adjustment available
  - missed planned workout
  - low-confidence food analysis needs confirmation

Sections:

- TodayPlanCard
- DailyTargetsCard
- ProgressOverviewCard
- QuickActionsRow
- PendingReviewCard

States:

- first-use empty
- active-plan state
- no-plan state
- loading
- AI unavailable but local data available

---

## 2. Plan tab

Purpose:
See current plan and plan history.

Subpages:

- Current Plan
- Day Detail
- Plan Adjustment Review
- Plan History

### 2.1 Current Plan page

Content:

- current plan block summary
- weekly structure
- today highlight
- upcoming 7 days list
- coach notes
- re-generate / adjust button

### 2.2 Day Detail page

Content:

- date
- focus type
- workout items
- run target
- calorie target
- water target
- coach note
- mark complete / partial / skipped / replaced

### 2.3 Plan Adjustment Review page

Content:

- why adjustment was triggered
- changed days
- old vs new summary
- accept / inspect

### 2.4 Plan History page

Content:

- historical plan versions
- date ranges
- replaced/archived labels

States:

- no plan yet
- active plan
- adjustment pending
- historical-only

---

## 3. Run tab

Purpose:
Dedicated running feature.

Subpages:

- Run Dashboard
- Active Run Session
- Run Summary Detail
- Run History

### 3.1 Run Dashboard

Content:

- start run button
- last run summary
- weekly run stats
- GPS readiness / permission state

### 3.2 Active Run Session

Content:

- map
- elapsed time
- distance
- pace
- pause / resume / finish
- signal status
- battery or tracking hints if needed

### 3.3 Run Summary Detail

Content:

- route map
- distance
- duration
- average pace
- split-like summary if later supported
- link to related plan day if any

### 3.4 Run History

Content:

- session list by date
- quick stats

States:

- permission denied
- weak signal
- ready to start
- tracking
- paused
- interrupted recovery
- finished

---

## 4. Logs tab

Purpose:
Central place for all records except running.

Recommended sub-tabs inside Logs:

- Meals
- Water
- Weight
- Measurements
- Workouts

### 4.1 Meals page

Content:

- today’s meal timeline
- add meal manually
- photo meal entry
- pending AI confirmation items
- daily calorie total

Subpages:

- Meal Photo Review
- Meal Detail/Edit

### 4.2 Water page

Content:

- today water total
- quick add buttons
- history chart/list

### 4.3 Weight page

Content:

- latest weight
- quick add
- trend chart
- history list

### 4.4 Measurements page

Content:

- latest waist/chest/hip/etc
- add/edit measurement
- trend chart or list

### 4.5 Workouts page

Content:

- workout completion history
- ad hoc workout logging
- manual edit of completion details

States:

- empty history
- partial history
- AI meal pending confirmation
- manual correction flow

---

## 5. Me tab

Purpose:
Profile, goals, AI settings, and app settings.

Subpages:

- Profile
- Goal Settings
- AI Settings
- Summary Review
- App Settings

### 5.1 Profile

Content:

- body baseline
- height
- training level
- equipment access
- schedule constraints
- injury notes

### 5.2 Goal Settings

Content:

- current goal
- target weight
- target timeline
- calorie strategy
- hydration target

### 5.3 AI Settings

Content:

- base URL
- model name
- test connection action
- prompt/debug options if needed
- note that API key uses secure local storage

### 5.4 Summary Review

Content:

- weekly summaries
- planning insights
- what AI is using for future planning

### 5.5 App Settings

Content:

- units
- default water quick-add sizes
- running options
- summary window days
- export/debug options later

---

## Suggested modal / utility flows

These should be accessible as modal flows:

- Quick Add Water
- Quick Log Weight
- Mark Workout Completion
- Meal Photo Capture / Pick Image
- Meal AI Review and Confirm
- Manual Meal Editor
- Plan Adjustment Explanation

---

## Recommended first implementation order for screens

1. Onboarding flow
2. Home
3. Goal Settings
4. AI Settings
5. Current Plan
6. Day Detail
7. Mark Workout Completion
8. Meals page
9. Meal Photo Review
10. Water page
11. Weight page
12. Measurements page
13. Run Dashboard
14. Active Run Session
15. Run Summary Detail
16. Weekly Summary Review
17. Plan History

---

## Onboarding flow

Recommended onboarding pages:

1. Welcome
2. Basic profile
3. Baseline body data
4. Goal setup
5. Schedule / equipment / restrictions
6. AI configuration
7. Generate first plan

The onboarding should end with:

- profile saved
- goal saved
- AI connection ready
- initial plan request prepared

---

## Critical UX rules

- Home must remain useful even if AI is temporarily unavailable.
- Meals from photo must go through confirmation before final save.
- Running must function without AI.
- The user must always know whether data is:
  - planned
  - logged
  - AI-suggested
  - AI-confirmed
  - manually corrected
- Plan adjustments should show a concise reason.
