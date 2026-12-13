# CalSnap AI — 2 lifetime logs, then the 7-day trial

Do not build this file. The current first open is `docs/HARD_PAYWALL.md`.

Ready to build. Not built. Do not ship this on the live 1.1.0 listing. 1.1.0 stays one free meal a day, and its trial sheet can still be closed.

This is a new App Store version. `runtimeVersion` follows the app version, so an EAS update of 1.1.0 cannot carry it. Rewrite the App Store description before the build is submitted.

## Product

A new install gets 2 food logs in total. A photo, a barcode, a quick add, or a staple each uses one. Log number 3 opens the trial sheet. That sheet has no Skip and no X.

- Yearly stays preselected at $49.99/year. Monthly is $9.99/month. Both include a 7-day trial. Nothing is charged today.
- Sign in with Apple does not unlock Pro.
- Restore Purchases stays on the trial sheet.
- Water, weight, streaks, and Insights stay available before the trial. Meal logging does not, once the 2 are used.
- Calories, macros, oil, portion, and glucose math do not change.

## After install

1. Goal setup stays: body and goal, lifestyle and cooking style, personal roadmap.
2. Skip and the roadmap button both land on one screen. It has no X. The words are:

   **2 free food logs, total.** Not 2 per day. A photo, a barcode, a quick add, or a staple each uses one of those 2. Log number 3 starts a 7-day free trial. You pay nothing today.

   The button is **Start My Journey**.
3. The app opens. The first 2 logs save and show calories and macros.
4. The third log opens the trial sheet and does not save a meal. The sheet cannot be closed. After Apple confirms the trial, logging unlocks.

## Who is not affected

The 9 active trials and the 1 paid customer are the same case: RevenueCat `pro_access` is active. This change must not bill them, end a trial early, delete meals, or block a log.

- While `pro_access` is active, the 2-log limit and the sheet with no X do not apply. A Pro log is not counted.
- Their trial end date, renewal, and price stay with Apple. The app update does not change the subscription.
- The saved profile already has `is_pro_subscriber: true`. Logging stays open from that saved value until RevenueCat answers. A failed, slow, or empty RevenueCat response must not clear Pro and must not open the locked sheet.
- Only a successful RevenueCat reply with no active `pro_access` may treat that phone as free.
- If one of these 10 later loses Pro, they are treated as a free user whose lifetime count is still 0. They get the same 2 logs, then the trial sheet. They are not locked out the moment the trial ends.
- Delete Account, sign-out, Clear History, a new day, and setting the clock back do not restore the 2. The count stays in the iOS keychain, same as today’s meal count.

A different iPhone can receive 2 new logs. The keychain is per phone. This version does not add a server account to stop that.

## Tech design

The gate is one lifetime number, `lifetimeLogs`, on the quota record already stored in the keychain under `calsnap_meal_quota`.

- Missing `lifetimeLogs` on an old record starts at 0. The old daily count is ignored, because that number resets every midnight and cannot be turned into a lifetime total. A free user who updates gets 2 logs.
- Pro logs do not increment it.
- Do not add a flag that blocks someone because they used to be Pro. The active entitlement is the only Pro check. The saved `is_pro_subscriber` value protects the 10 people until RevenueCat confirms it.
- Day rollover, clock rollback, and a future date must not reduce `lifetimeLogs`.
- The phone checks this before a photo, barcode, quick add, or staple is saved. The third attempt opens the paywall and does not call the camera analysis.

The photo Cloud Function still counts in memory, per user, per day, and that cap is 1. Two free photos on the same day would make the second analysis fail. When this app ships, set the function env `FREE_DAILY_SNAP_LIMIT` to 2 and redeploy `analyzeMeal`. The phone still stops log number 3. Do not add a database for a lifetime server count in this version.

The automatic “One free meal a day” launch sheet goes away. It contradicts the new sentence. Feature and upgrade sheets, such as the oil slider lock during the 2 free logs, keep their X.

The third-log sheet uses a new paywall reason, `free_logs_used`. For that reason only, hide the X and ignore the system close. Yearly stays the default plan.

## Copy

Onboarding confirmation, exact text above.

Trial sheet for `free_logs_used`:

- Headline: Your 2 free food logs are used
- Body: A photo, a barcode, a quick add, or a staple each used one. Start the 7-day free trial to log the next meal. You pay nothing today.

Replace every “1 free meal a day” string:

- `config/pricing.json` — badge, banner, home note, limit detail, launch and second-meal headlines, free-tier label. Add `lifetime_log_limit: 2`.
- Snap badge: “2 free logs left”, then “1 free log left”, then “Free logs used”.
- Staples undo toast: the used log stays used. It is not “today’s free meal”.
- Settings plan label.

App Store description, replace the free-plan paragraph:

CalSnap AI includes 2 free food logs, total. A photo, a barcode, a quick add, or a staple each uses one. The next log starts a 7-day free trial, then $9.99/month or $49.99/year. You pay nothing today. Cancel anytime before the trial ends.

Review notes: the 2-log sentence appears before the first log, including after Skip. Log number 3 opens a trial sheet with no Skip and no X. Restore Purchases is on that sheet. Use a Sandbox Apple ID.

## Code to change

Paywall. Six screens open `PaywallModal`. The locked sheet is only for a third food log. The other sheets keep their X.

- `components/PaywallModal.tsx` — hide the X and ignore the system close only when the reason is `free_logs_used`. Keep Restore Purchases. Yearly stays preselected. `feature` and `upgrade` still close.
- `app/(tabs)/snap.tsx` — camera, the saved photo, the quota banner, and the barcode button. A used-up free user gets `free_logs_used`. Badge and banner use the new “2 free logs” strings.
- `app/(tabs)/index.tsx` — remove the automatic launch sheet. Home note, quick add, and any other log gate use the lifetime rule and `free_logs_used`.
- `components/BarcodeScannerModal.tsx` — its own paywall. Third log uses `free_logs_used` and does not save.
- `components/StaplesBar.tsx` — its own paywall, plus the undo toast. Third staple uses `free_logs_used`.
- `components/QuickAddModal.tsx` — no paywall of its own. It calls `consumeFreeMealLog`, and Today opens the sheet. The third quick add must not save.
- `app/(tabs)/settings.tsx` — the upgrade sheet stays closable. The plan label and the limit note come from the new copy.
- `app/(tabs)/insights.tsx` — the PDF sheet stays a closable `feature` sheet. It does not use the 2-log gate.

Rules and storage.

- `services/freeTier.js` and `services/freeTier.d.ts` — `lifetimeLogs`, limit 2, no daily reset of that count. Add the `free_logs_used` reason and its copy. Do not block someone for having been Pro.
- `services/secureQuota.js` and `services/secureQuota.d.ts` — read and write `lifetimeLogs`. A failed keychain read must not wipe the count.
- `services/storage.ts` — `canLogAnotherMeal` and `consumeFreeMealLog` use the lifetime count. Active Pro skips it. Delete Account and Clear History leave the keychain record in place.
- `services/api.ts` — the photo request must use the same lifetime gate. It still checks the old daily limit on its own, so leaving it would reject a second photo for the wrong reason.
- `app/_layout.tsx` — keep setting Pro from active `pro_access`. Do not clear Pro when RevenueCat fails to answer.
- `components/OnboardingModal.tsx` — the 2-log sentence on both Skip and finish. No X on that screen.
- `config/pricing.json` — every free-tier sentence, plus `lifetime_log_limit: 2`.
- `app.json` — next version above 1.1.0, then a new store binary.
- `backend/analyzeMeal/index.js` — redeploy with `FREE_DAILY_SNAP_LIMIT=2`. `quota.js`, the prompt, and the nutrition math stay as they are.

Tests that must move with the rules: `test/free_tier.test.js`, `test/secure_quota.test.js`, `test/security_and_limits.test.js`. The server test may keep exercising a daily cap of 1. Production is the env value 2.

## Tests

New lifetime rules need 100% line, branch, and function coverage. Keep the existing daily-quota tests only where a daily count still exists for the server. Add phone tests for:

- Logs 1 and 2 are allowed. Log 3 is blocked.
- A photo, barcode, quick add, and staple share the same count.
- A new day, a clock set backward, and a future date do not restore a log.
- Delete Account and Clear History do not restore a log.
- Reinstall on the same phone keeps the count.
- Pro does not consume a log. A saved Pro profile stays allowed until RevenueCat confirms the entitlement is gone.
- Losing Pro with a lifetime count of 0 still allows 2 logs.
- An old keychain record with only a daily count starts at 0 lifetime logs.
- `free_logs_used` copy matches the sentences above.

## Leave alone

- Oil math, portion math, glucose labels, and the meal analysis prompt.
- The live 1.1.0 binary and its “1 free meal a day” listing, until this version is approved.
- The 9 active trials.
