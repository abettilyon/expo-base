# GuideApp 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

This is a POC application to learn expo and react native.  

The goal of this project is have a fully producionized pipeline setup to support IOS, Android and web that can be built upon for future app ideas.


## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

## Quick command reference

- Launch iOS simulator (Expo Router entry): `npm run ios`
- Launch Android emulator: `npm run android`
- Connect a physical device/dev client build: `npx expo start --dev-client` on a specific device `--device "Allen’s iPhone"`
- Build an internal preview release (standalone, no USB): `npx eas build --profile preview --platform ios`
- Build a TestFlight-ready binary: `npx eas build --profile testflight --platform ios`
- Submit latest iOS build to TestFlight: `npx eas submit --platform ios --profile release --latest --id <apple-app-id>`
- Run quality checks before commits: `npm run ci`
- Publish an OTA update to the preview channel: `npx eas update --branch preview --message "Describe the change"`
- Publish an OTA update to the release channel: `npx eas update --branch release --message "Describe the change"`

## CI/CD

GitHub Actions orchestrates builds from `.github/workflows/ci.yml` and mirrors our branching strategy.

- **All branches** trigger the `checks` job, which runs `npm run ci` (lint, typecheck, and tests) on Ubuntu using Node.js 20.
- **`main` pushes** run the `ios_testflight` job. It signs in to Expo with `EAS_TOKEN`, executes `eas build --profile testflight --platform ios`, and submits the artifact to App Store Connect via `eas submit --platform ios --profile release`.
- **Feature branch pushes** (any branch except `main`) run the `ios_preview` job. It performs `eas build --profile preview --platform ios` and leaves a TODO step to fan out the download link to registered devices.
- **Android** and **Web** pipelines are stubbed jobs today; they depend on the quality checks and echo a TODO so we can bolt on platform-specific steps without reshaping the workflow later.

### Required secrets

Add the following repository secrets before enabling the production steps:

- `EAS_TOKEN` — generated via `npx eas token:create` for the Expo/EAS account (our GitHub Action installs the global `eas` binary and invokes it directly).
- `APPLE_ID` — Apple developer account email used for App Store Connect submissions.
- `APPLE_APP_SPECIFIC_PASSWORD` — app-specific password tied to the Apple ID.
- `APPLE_TEAM_ID` — 10-character Apple Team identifier for the membership used to sign.
- `APPLE_APP_IDENTIFIER` — App Store Connect bundle identifier (e.g., `com.example.app`).

After Apple credentials change (new certificate, profile, or account), run `npx eas credentials:configure-build --platform ios --profile testflight` locally to revalidate them; once they succeed, non-interactive GitHub Actions builds can reuse the stored credentials until they expire.

Additional Apple credentials (team ID, key ID, etc.) can be declared as needed in the workflow once we finalize how we authenticate with App Store Connect. All jobs export `EXPO_NO_INTERACTIVE=1` to guarantee non-interactive CLI runs.

Run `npm run ci` locally and kick off the relevant `eas build` command before merging to ensure parity with CI behavior.

### Over-the-air updates

- Build profiles now target EAS Update channels (`development`, `preview`, `release`). The preview job uses the `preview` channel; TestFlight/production builds use the shared `release` channel.
- On first use, create the channels (one time): `npx eas channel:create preview --branch preview` and `npx eas channel:create release --branch release` (add a `development` channel if you want OTA updates for dev clients). These commands must be run locally with `EAS_TOKEN` available.
- OTA publishing flow: run `npx eas update --branch <preview|release|development> --message "short description"`; devices built from the matching profile download the new bundle automatically. Only publish JS/asset changes—native code still requires a new binary.
- OTA pushes are manual for now. Trigger the command locally after merging or finishing validation on the target branch. We can automate this with GitHub Actions later if we decide to add an “EAS Update” workflow.
- If you ever want to disable OTA updates entirely, remove the `updates.url` block from `app.json` and delete the channel mappings from `eas.json`.

### Run on a physical device (dev client)

- Connect the device via USB and trust the computer (enable USB debugging on Android).
- Build and install the dev client: iOS `npx expo run:ios --device "<Your Device Name>"`, Android `npx expo run:android`.
- Start Metro with `npx expo start --dev-client`, then open the app by scanning the QR code or selecting the device from the CLI prompt.
- Re-run the `expo run:*` command whenever native code or SDK versions change; JS-only updates just need Metro to reload.

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Google authentication setup

Google sign-in requires OAuth client IDs created in Google Cloud and exposed to Expo via environment variables.

1. In the [Google Cloud Console](https://console.cloud.google.com/apis/credentials) create OAuth client IDs for Web, iOS, and Android (plus an optional Expo Go client) after configuring the OAuth consent screen and enabling the Google People API.

   - For the **web redirect URI** you’ll need `https://auth.expo.io/@<expo-username>/poc-guide-app`. Your Expo username appears in the Expo UI (top-right avatar) or via `npx expo whoami`. The project slug `poc-guide-app` comes from `app.json`.
   - If you plan to sign in through **Expo Go**, grab the current Expo Go SHA-1 fingerprint and the `host.exp.exponent` package name from the Expo docs UI: [Google authentication guide](https://docs.expo.dev/guides/authentication/#google).

2. Copy the client IDs into a `.env` file at the project root:

   ```env
   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your_ios_client_id
   # Optional if you support additional platforms:
   # EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your_web_client_id
   # EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=your_android_client_id
   # EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID=your_expo_go_client_id
   ```

3. Restart the Expo dev server (`npx expo start`) so the variables are picked up. When building in CI or EAS, set the same variables in your secret manager.

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
