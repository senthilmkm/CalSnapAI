# analyzeMeal rollback

Use this if a new deploy of `analyzeMeal` is live and photo snaps fail. The function stays one function, on the same URL. A new deploy adds a revision. The revision that was serving before that deploy is the copy you restore.

Function: `analyzeMeal`  
Project: `calsnap-ai-app`  
Region: `us-central1`  
URL: `https://us-central1-calsnap-ai-app.cloudfunctions.net/analyzeMeal`

Run the commands from PowerShell. Separate commands with `;`, not `&&`. Pass `--project=calsnap-ai-app` on every command. Do not run `gcloud config set`. Do not print the Gemini key, the app secret, or the function environment.

Do not create a second function. Do not change `FREE_DAILY_SNAP_LIMIT`.

## 1. Save the live revision before you deploy

Confirm the function is 2nd gen and write down the Cloud Run service name:

```powershell
gcloud functions describe analyzeMeal --gen2 --region=us-central1 --project=calsnap-ai-app --format="yaml(state,environment,updateTime,serviceConfig.service)"
```

`environment` must be `GEN_2`. The last part of `serviceConfig.service` is the Cloud Run service name. For this function that name is `analyzemeal`. If the command prints a different name, use that name in the commands below.

List revisions and copy the name of the row that has 100% traffic:

```powershell
gcloud run revisions list --service=analyzemeal --region=us-central1 --project=calsnap-ai-app
```

Keep that name. This document calls it `PREVIOUS_REVISION`. That revision is the rollback target. It is the running copy, including its environment and secret binding. Git commit `c89b196` is the previous committed source. Use it only in section 4, and only after you have confirmed it matches the revision you are restoring.

## 2. Decide whether a rollback is required

After the new deploy, list revisions again.

- The new revision has 0% traffic, or the deploy failed before it became healthy. The previous revision is still serving. Stop. Photo snaps are still on the old code.
- The new revision has 100% traffic and a photo snap fails, times out, or returns an error. Continue to section 3.

A missing fiber field is not a failure. The current App Store app ignores fiber. Calories, protein, carbs, fat, and oil still save.

## 3. Send traffic back

Replace `PREVIOUS_REVISION` with the name saved in section 1:

```powershell
gcloud run services update-traffic analyzemeal --region=us-central1 --project=calsnap-ai-app --to-revisions=PREVIOUS_REVISION=100
```

Confirm the saved revision is back at 100%:

```powershell
gcloud run revisions list --service=analyzemeal --region=us-central1 --project=calsnap-ai-app
```

The URL does not change. Leave the bad revision in the list until the photo check below succeeds. Deleting it is not part of the rollback.

The same action is in the console: Cloud Run, service `analyzemeal`, region `us-central1`, Revisions, manage traffic, set `PREVIOUS_REVISION` to 100%.

## 4. Redeploy old source only if the revision is gone

Use this section only when section 3 cannot be done because `PREVIOUS_REVISION` no longer exists. This path deploys source again. It can change settings if the deploy command replaces them.

Do this from a copy of the known source. Do not checkout over the working tree. The 1.4.0 edits are uncommitted, and a checkout would mix them with the rollback.

```powershell
git archive c89b196 backend/analyzeMeal -o $env:TEMP\analyzeMeal-c89b196.zip
Expand-Archive -Path $env:TEMP\analyzeMeal-c89b196.zip -DestinationPath $env:TEMP\analyzeMeal-c89b196 -Force
```

Read the live settings first:

```powershell
gcloud functions describe analyzeMeal --gen2 --region=us-central1 --project=calsnap-ai-app
```

Deploy that extracted source with the same runtime, memory, timeout, entry point, and secret binding shown by that command. Do not pass `--set-env-vars`. Do not pass `--clear-env-vars`. Do not pass a new secret value. Do not change `FREE_DAILY_SNAP_LIMIT`.

If those flags are not already written down from the last successful deploy, stop and use the console revision list again before deploying source.

## 5. Check one photo

On a phone that still has the current App Store app, take one food photo.

The snap succeeds when the meal saves calories, protein, carbs, and fat. Fiber can be absent on that app. A second photo on a free account can still be stopped by the daily snap limit. That limit is existing behavior, not a failed rollback.

Then stop. Do not deploy again until the saved revision is serving and that photo has saved.
