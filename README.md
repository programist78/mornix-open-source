# Mornix

Mornix is a mobile alarm clock that asks you to complete a wake-up mission. You can schedule alarms, choose missions such as math, a photo hunt, or stretching, combine missions into a routine, and review your alarm activity. The app uses Expo and React Native. The backend is a Node.js GraphQL API backed by MongoDB.

- [`app/`](app/) contains the mobile app, mission logic, and the Swift module for AlarmKit, audio playback, and camera-based missions.
- [`server/`](server/) contains the GraphQL schema and resolvers, MongoDB models, and subscription and notification integrations.

## Screenshots

<img src="docs/screenshots/mornix-screens.webp" alt="Mornix alarm dashboard and the coffee mug photo mission" width="640">

## Run the API locally

Use Node.js 22.15 or newer within the 22.x release line and a local MongoDB server. Start MongoDB before running the API. The example uses a fresh `mornix_dev` database. MongoDB creates it as needed.

```sh
cd server
npm ci
cp .env.example .env
openssl rand -hex 32
```

Put the generated value in `JWT_SECRET` in `.env`, then run:

```sh
npm run build
npm start
```

In another terminal, confirm that the GraphQL endpoint responds:

```sh
curl -fsS http://127.0.0.1:4000/graphql \
  -H 'Content-Type: application/json' \
  --data '{"query":"{ __typename }"}'
```

The response is `{"data":{"__typename":"Query"}}`. Run `npm run dev` from `server/` for restart on changes or `npm run codegen` after editing the GraphQL schema.

## Run the iOS app

Use macOS, a recent Xcode with an iOS Simulator runtime, CocoaPods, Node.js 22, and Bun 1.3. Use an iOS 26 or newer SDK for AlarmKit. The local Expo development build includes the custom Swift module.

```sh
cd app
bun install --frozen-lockfile
cp .env.example .env
bun run ios
```

Choose an iOS simulator if Expo prompts. The app opens to the Mornix welcome screen. You can begin onboarding without provider configuration. Use your own identity and store configuration to complete sign-in and the subscription flow. Use a physical iPhone to test alarms from the lock screen, camera missions, and store purchases. On Android, `bun run android` generates the Android project with the Android SDK and a device or emulator. Use `http://10.0.2.2:4000` for the backend from a standard Android emulator. A physical phone needs a reachable API host and a development build with the corresponding bundle configuration.

For UI development after installing the development build, run `bun run start`. Use `bun test` for the existing app tests and `bunx tsc --noEmit` for the TypeScript check.

## Configure integrations

Use [`app/.env.example`](app/.env.example) and [`server/.env.example`](server/.env.example). Set `EXPO_PUBLIC_BACKEND_URL` to the API origin without `/graphql`. Set `HOST` explicitly when exposing a development API to a phone on your network. Supply your own bundle identifiers, signing, and service configuration for builds distributed outside the simulator. The app bundle exposes variables prefixed with `EXPO_PUBLIC_`.

| Feature | Setup |
| --- | --- |
| Apple sign-in | Configure Sign in with Apple for your iOS bundle ID and set `APPLE_CLIENT_ID` on the server to the token audience. |
| Google sign-in | Set the web and iOS OAuth client IDs and the iOS URL scheme in the app. Set `GOOGLE_CLIENT_IDS` on the server to the comma-separated audiences your build uses. Use your own Android Firebase file when needed. |
| Subscriptions and paid referrals | Configure RevenueCat client SDK keys, your store products, and an active entitlement named `Pro`. The backend accepts RevenueCat webhooks when `REVENUECAT_WEBHOOK_TOKEN` is configured. Set the webhook's authorization header to `Bearer <your token>` in RevenueCat. Paid referral credit comes from authenticated, completed App Store or Play Store charges. |
| Push notifications | Configure your Expo project ID and push credentials for your build. Local alarm scheduling can be tested independently. |
| Image upload and wake receipts | Provide an S3 bucket and region with AWS credentials for uploads. Set `WAKE_RECEIPT_BASE_URL` to the directory that serves `1.webp` through `31.webp`. |
| Demo videos, analytics, and support | The examples list settings for hosted mission previews and policy/support links, and optional AppsFlyer, PostHog, Sentry, and Telegram integrations. |

## License

The project is available under the [MIT License](LICENSE). Dependencies are distributed under their own licenses. The reading mission uses 113 public-domain passages with the original mission references and reading timers. [World English Bible Classic](https://www.ebible.org/find/details.php?id=eng-web)
