# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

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
- Connect a physical device/dev client build: `npx expo start --dev-client`
- Build an internal preview release (standalone, no USB): `npx eas build --profile preview --platform ios`
- Build a TestFlight-ready binary: `npx eas build --profile testflight --platform ios`
- Run quality checks before commits: `npm run ci`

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
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=your_web_client_id
   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=your_ios_client_id
   EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=your_android_client_id
   EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID=your_optional_expo_go_client_id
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
