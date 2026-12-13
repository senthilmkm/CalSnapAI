# Hard paywall at the end of the first open

This is the design to build. It is not in the app yet.

A first-time download sees three steps, in this order, and cannot open Today until the trial starts or an existing plan is restored.

1. Screen 1: “Snap a meal. See the calories.” One button, **Continue**.
2. Six questions: goal, sex, age, height, weight, activity.
3. The trial screen, with their calorie target on it. This is the hard paywall.

Yearly is selected at $29.99. Monthly is $9.99. The trial is 7 days. Nothing is charged until they confirm Apple’s sheet.

The six goal questions are this first open. They are not the optional **Set Goal** card on Today. That card remains for people who are already in the app and want to edit a target.

## Who skips the whole flow

Skip means Today opens and this flow never appears.

- `profile.is_pro_subscriber` is already true, and RevenueCat has not returned a successful customer record that lacks `pro_access`. Active trials and paid plans both set this from `pro_access`. Do not treat them differently. A slow call, a thrown error, or a payload with no `entitlements.active` object does not clear Pro.
- RevenueCat returns `pro_access`, even when the saved profile still says free. Set Pro, then open Today. Do not flash screen 1, the questions, or the paywall.
- The phone already has one or more saved meals, or `lifetimeLogs` is 1 or more. They keep Today and the trial screen with **Back**. Deleting or clearing every meal does not put them into this flow. Do not describe that saved meal as a free snap, and do not send the morning reminder.
- Do not choose a route until the saved store has finished loading. Before that, meal count and Pro are empty and a returning phone would flash this flow.

Everyone else waits until RevenueCat has answered.

- RevenueCat has not answered yet, the saved profile is not Pro, and there is no saved meal and `lifetimeLogs` is 0: show **Checking your subscription**, **This stays until the subscription check finishes.**, **Try again**, and **Restore**. Do not open Today. Do not open screen 1 yet. A reinstalled subscriber looks like this until RevenueCat answers. **Try again** reads RevenueCat once more. A new phone with no network stays on this screen.
- RevenueCat answered, there is no `pro_access`, there is no saved meal, and `lifetimeLogs` is 0: start the flow below.
- That person already finished the six questions on an older open (`has_completed_onboarding` is true) and never saved a meal: skip screen 1 and the questions. Open the trial screen and show the calorie target already saved. **Change my answers** still goes to question 1.

When a customer read succeeds and `entitlements.active` is present with no `pro_access`, set `is_pro_subscriber` to false and `subscription_tier` to `free`. That is an ended trial or an ended paid plan. Then use the same route as any other free phone: saved meals or `lifetimeLogs` of 1 or more opens Today with the current **Back** trial screen. No meals and `lifetimeLogs` 0 opens this hard-paywall flow. Do not clear Pro when the read fails or `entitlements.active` is missing.

Delete Account clears meals and sets local Pro to false. It does not cancel Apple’s subscription. The next open uses the same check. If `pro_access` is still there, Today opens. If it is not, screen 1 opens.

Sign in with Apple does not grant Pro and is not part of this flow. The person cannot reach Settings until Today is open.

## Straight path

1. They open the app.
2. Screen 1. Title: **Snap a meal. See the calories.** Body: **A few questions set your daily calorie target. Then a 7-day free trial. After that, a photo shows the calories, protein, carbs, and fat.** Button: **Continue**. There is no **Not now**. No screen says a first photo, a first meal, or a snap is free.
3. Question 1: **What is your goal?** One line: **These answers set your daily calorie target.** Lose Weight, Maintain, or Build Muscle.
4. Question 2: **What is your sex?**
5. Question 3: **How old are you?**
6. Question 4: **How tall are you?**
7. Question 5: **What is your weight?** Current weight, target weight, and lb or kg.
8. Question 6: **How active are you?** Button: **Done**.
9. The trial screen. One line uses the target just calculated, for example **Your target is 1,840 calories a day.** Then **Start your 7-day free trial**, **You pay nothing today. Cancel anytime in Apple subscriptions.** Yearly is selected: **7 DAYS FREE**, **Start for free and save 75%**, **$29.99 billed annually**, **$2.50/mo**. Monthly is the other card: **$9.99/mo**, **7 days free**. Button: **Start 7-Day Free Trial**. Under it: **Nothing due today**. Fine print follows the selected plan: **7 days free, then $29.99 per year. Cancel anytime.** or **7 days free, then $9.99 per month. Cancel anytime.**
10. They confirm Apple’s sheet.
11. Today opens. The calorie target, protein, carbs, and fat from the six answers are saved. The camera, barcode, Quick Add, and staples work. **Set Goal** edits the same answers later.

The calorie number on the paywall is the same number `OnboardingModal` already calculates in `computeRoadmap` (Mifflin-St Jeor, activity multiplier, 0.8 for lose, 1.15 for build, floor 1,200). Do not invent a second formula. Show the rounded daily calories only. Do not show the goal date on the paywall.

## Other paths

Each of these is the only move from that spot. Do not add a second way through.

| Where they are | What they do | What they see next |
| --- | --- | --- |
| Screen 1 | Close the app | Screen 1 on the next open |
| Question 1 | **Back** | Screen 1 |
| Questions 2–6 | **Back** | The previous question |
| Any question | Close the app | Screen 1 on the next open. Answers from that visit are dropped. |
| Any question | **Done** or **Continue** while that answer is empty or invalid | Stay on that question. Show the error that question already uses. The trial screen does not open. |
| Question 6 | **Done**, with a valid answer | The trial screen, with the target |
| Trial screen | Close the app | The same trial screen on the next open, with the same target. They do not repeat the six questions. |
| Trial screen | **Change my answers** | Clears the pending goal, then question 1. The trial screen comes back only after **Done** on question 6. Closing the app after this returns to screen 1. |
| Trial screen | **Start 7-Day Free Trial**, then cancel Apple’s sheet | The trial screen stays |
| Trial screen | Store fails to load | Alert **Store Unavailable**. The trial screen stays. |
| Trial screen | Purchase finishes but `pro_access` is missing | Alert **Purchase Pending**. The trial screen stays. Today does not open. |
| Trial screen | **Restore**, and `pro_access` exists | Today |
| Trial screen | **Restore**, and no plan exists | The trial screen stays. Message: **No active subscription found.** |
| Trial screen | Terms or Privacy | That page, then the trial screen |
| Checking screen | **Try again**, or **Restore**, and `pro_access` exists | Today |
| Checking screen | **Try again** or **Restore**, and RevenueCat says there is no `pro_access` | Screen 1 |
| Checking screen | **Try again** or **Restore** fails | Checking screen stays |

There is no **Skip** on screen 1, the questions, or the trial screen. There is no back arrow and no swipe-away on the trial screen. Closing the app is the only way off the trial screen besides **Start 7-Day Free Trial**, **Change my answers**, **Restore**, Terms, and Privacy.

The tab bar is not usable during this flow. Today, Snap & Log, Insights, and Settings cannot be tapped. A full-screen cover sits over the tabs. Putting the cover only on Today is not enough, because the tab bar would still open Snap.

Do not set `has_completed_onboarding` and do not write the goal into the saved profile until Apple’s sheet or Restore returns `pro_access`. Writing it earlier would let the current “already using the app” check drop them onto Today. Save a pending goal only after **Done**, and commit it at the moment Pro is set.

## No free snap

Nobody gets a free food photo, barcode, Quick Add, or staple. A person who is not Pro cannot save one. The trial starts first.

`foodLogAccess` in `services/freeTier.js` must not return `free_photo` for a non-Pro phone. `consumeFreePhoto` in `services/storage.ts` must not save a meal and then open the trial. `app/(tabs)/snap.tsx` must not take the `gate.reason === 'free'` path.

`lifetimeLogs` stays in storage so an existing phone that already saved a meal still opens Today. It is not shown, and it is not described as a free snap.

## Morning reminder

Do not send the reminder whose text is **Your plate is saved. The next photo starts a 7-day trial. Nothing is due today.** That note is the free-snap offer.

On launch, cancel notification id `calsnap-trial-reminder` if it is waiting. Do not schedule it again. This includes someone who already saved a meal and has not started the trial.

Change `services/trialReminder.js`, `services/trialReminderSync.ts`, and `test/trial_reminder.test.js` for that. Breakfast, lunch, dinner, and streak reminders stay. They are chosen in Settings after Today is open.

## Existing users, stated once

- Pro, including an active trial and a paid plan: Today. No screen 1, no questions, no hard paywall.
- Free, with at least one saved meal, or with `lifetimeLogs` of 1 or more even if every meal was deleted: Today. The next photo, barcode, Quick Add, or staple opens the trial screen, and **Back** keeps the meal. The words do not say a first photo was free. Use **A photo, barcode, Quick Add, or staple starts a 7-day free trial. You pay nothing today.** Meals already saved stay on this phone.
- Free, with no saved meal, including someone who already tapped **Not now** on the current first screen: the new flow on the next open, after RevenueCat confirms they are not Pro.

## Copy

No user-facing sentence may say “first food photo,” “free photo,” “one free,” “your plate is saved,” or “the next photo starts a trial.”

Replace these `config/pricing.json` strings:

- `free_tier.banner_text`
- `free_tier.home_note`
- `free_tier.limit_detail`
- `free_tier.free_logs_subheadline`
- `free_tier.trial_required_subheadline`

Add a `hard_paywall` block for screen 3. The hard paywall also must not say “to continue.”

Every place a person can still read a free-snap offer, found by scanning the repo. Change these in the same update as the hard paywall. Do not leave one of them on the old sentence.

| File | What it says today | What to do |
| --- | --- | --- |
| `config/pricing.json` | `banner_text`, `home_note`, `limit_detail`, `free_logs_subheadline`, `trial_required_subheadline` say “Your first food photo is saved.” `daily_snap_limit` and `lifetime_log_limit` are old caps. | Replace the five sentences. Do not show the two cap numbers. |
| `services/freeTier.js` | Fallback copy repeats “Your first food photo is saved.” `foodLogAccess` returns `free_photo`. | Same new sentences. A non-Pro photo is not allowed. |
| `services/freeTier.d.ts` | Reason includes `free_photo`. | Remove that success reason. |
| `services/storage.ts` | `consumeFreePhoto` saves a non-Pro photo when `free_photo` is allowed. | Do not save that photo. |
| `app/(tabs)/snap.tsx` | Saves the meal when `gate.reason === 'free'`. | Remove that branch. |
| `components/PaywallModal.tsx` | “A barcode, Quick Add, staple, or another photo uses this trial.” | “A photo, barcode, Quick Add, or staple starts a 7-day free trial.” Keep “Meals already saved stay on this phone.” |
| `components/FirstOpenDemo.tsx` | **Snap your first meal** and **Not now**. | Screen 1, one **Continue** button. |
| `components/StaplesBar.tsx` | Toast: “Removed. That free log stays used.” | “Removed.” Do not say “free log.” |
| `app/(tabs)/index.tsx` | Banner: “The next food log starts a 7-day free trial. Nothing is due today.” | Keep this banner only for a phone that already has a saved meal and is not Pro. It does not mention a free snap. |
| `services/trialReminder.js` | “Your plate is saved. The next photo starts a 7-day trial.” | Do not schedule. Cancel id `calsnap-trial-reminder`. |
| `index.html` | “That first food photo is saved.” | Remove that promise. |
| `config/index.html` | Badge “Your first food photo is free” and two more free-photo paragraphs. | Remove that promise. |
| `docs/first-run-preview.html` | “Snap your first meal,” **Not now**, and “this uses the one free photo.” | This preview is the old path. Do not use it for the hard paywall. |
| `test/free_tier.test.js` | Expects `free_photo` and “first food photo.” | Expect the new rule. |
| `test/trial_reminder.test.js` | Expects “Your plate is saved.” | Expect the reminder not to be scheduled. |

`onboarding_trial_paywall_plan.md` is an old plan. Do not follow it. It still says one free meal a day.

The server log “Free photo analysis already used.” is not shown in the app. Do not redeploy `analyzeMeal`. The phone does not send a food photo unless the person is Pro.

App Store description and screenshots are not in this repo. Update them in App Store Connect before the week test. The images under `store-screenshots/` are not part of this code change.

## Files to change

- `app/(tabs)/_layout.tsx` — full-screen cover over all tabs while the person is in this flow.
- `app/_layout.tsx` — after quota restore, read RevenueCat before choosing Today, the checking screen, or the flow. If the saved profile is already Pro, open Today immediately and do not wait. When that read later succeeds with no `pro_access`, clear Pro and route again. The listener does the same: `pro_access` sets Pro true; a present `entitlements.active` map with no `pro_access` sets Pro false. A missing or failed payload returns without changing Pro.
- `app/(tabs)/index.tsx` — stop opening `FirstOpenDemo` for people in this flow. Leave Today as it is for Pro users and for free users who already have a meal.
- `components/FirstOpenDemo.tsx` — become screen 1: one **Continue** button. Remove **Not now** and the camera launch.
- `components/OnboardingModal.tsx` — first-open mode: six questions, **Back**, **Done** on the last question, no **Skip**. **Done** stores the pending goal and opens the paywall. It does not call `completeOnboarding` yet. The editor used from **Set Goal** after Today is open stays as it is.
- `components/PaywallModal.tsx` — a hard-paywall mode: no back control, `onRequestClose` does not close it, show the calorie target, **Change my answers**, the plan cards, the purchase button, and Terms · Privacy · Restore. On `pro_access`, commit the pending goal, set `has_completed_onboarding`, set Pro, then close.
- `services/freeTier.js` and `services/freeTier.d.ts` — `hardPaywallRoute`, as above. `foodLogAccess` does not allow a non-Pro photo. Remove the `free_photo` success path.
- `services/storage.ts` — pending goal fields. Commit them only when Pro is set. `consumeFreePhoto` does not save a non-Pro photo. `deleteAccount` already clears meals and local Pro; do not also clear the keychain quota.
- `services/trialReminder.js` and `services/trialReminderSync.ts` — cancel `calsnap-trial-reminder` and do not schedule it.
- `app/(tabs)/snap.tsx` — remove the branch that saves a photo because `gate.reason === 'free'`.
- `types/nutrition.ts` — pending goal type, only if the profile needs a new field.
- `config/pricing.json` — add `hard_paywall` strings and replace the five `free_tier` strings listed under Copy.
- `index.html`, `config/index.html`, and `docs/first-run-preview.html` — remove the free-photo promise.
- `test/free_tier.test.js` and `test/trial_reminder.test.js` — match the rules above.
- `services/goalMath.js` — no formula change. The paywall displays the calories `computeRoadmap` already returns.

Do not change these for this feature:

- `backend/analyzeMeal/` stays deployed as it is. The phone does not send a food photo unless the person is Pro.
- Meal reminder scheduling in `services/notifications.ts`, oil math, portion math, and the calorie formula.

Guards to add even with the cover, so a tab press cannot log food for someone who has no meal and is not Pro:

- `app/(tabs)/snap.tsx`
- `components/BarcodeScannerModal.tsx`
- `components/StaplesBar.tsx`
- `components/QuickAddModal.tsx`
- Quick Add’s opener in `app/(tabs)/index.tsx`

Those guards call the same route function. They do not open the soft trial screen for a person who has not finished this flow.

## Tests

Add `test/hard_paywall.test.js` for `hardPaywallRoute`:

- Saved Pro, RevenueCat empty or failed: `today`.
- Saved Pro, RevenueCat succeeded with no `pro_access`, and the phone has a saved meal or `lifetimeLogs` of 1 or more: clear Pro, then `today`.
- Saved Pro, RevenueCat succeeded with no `pro_access`, no meals, `lifetimeLogs` 0: clear Pro, then `intro` or `paywall`.
- Saved free, RevenueCat `pro_access`: `today`.
- Saved free, one or more meals, RevenueCat says not Pro: `today`.
- Saved free, zero meals, `lifetimeLogs` 1 or more: `today`.
- Saved free, no meals, `lifetimeLogs` 0, RevenueCat not finished: `checking`.
- Saved free, no meals, RevenueCat says not Pro, no pending goal: `intro`.
- Same, with a pending goal: `paywall`.
- Saved free, no meals, `lifetimeLogs` 0, onboarding already completed, RevenueCat says not Pro: `paywall`, using the saved calorie target.
- Active trial and paid are the same case: Pro is true.

Update `test/free_tier.test.js` so a non-Pro photo is not allowed, and so paywall copy does not include “first food photo.” Update `test/trial_reminder.test.js` so the free-snap reminder is not scheduled. Leave the quota storage tests that only check `lifetimeLogs` is kept.

## Ship

This ships in App Store version 1.5.0. `runtimeVersion` follows the app version, so an update of 1.4.0 cannot carry it. Do not ship it until the tests above pass and a Pro phone still opens Today with no screen 1.
