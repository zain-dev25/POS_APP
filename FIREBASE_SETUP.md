# Firebase setup

## Project configuration

1. Register a Firebase Web app in the `pos-app-5a8ff` project. The Firebase JavaScript SDK uses the web app configuration for Android.
2. Keep the `EXPO_PUBLIC_FIREBASE_*` values in local `.env`. These values are client identifiers, not service-account credentials. Do not put Admin SDK keys in the app.
3. Enable **Authentication → Sign-in method → Email/Password**. Create the owner account from Firebase Console or another trusted administrative process; this app has no public registration route.
4. Create the default Cloud Firestore database and enable Firebase Storage.
5. Sign in once on the app, then use Authentication to copy the owner's UID. In Firestore Console, create `shops/{ownerUid}` with fields `id` (same UID), `shopId` (same UID), `ownerUid` (same UID), `shopName` (string), `createdAt` (timestamp), and `updatedAt` (timestamp). Shop documents are intentionally not writable by the client.
6. Deploy the checked-in rules from an authenticated Firebase CLI session with `firebase deploy --only firestore:rules,storage`. Review existing project rules first because deployment replaces the active ruleset.

The app uses the authenticated UID as `shopId`. Firestore and Storage rules authorize access only when `shops/{shopId}.ownerUid` equals the authenticated UID. Local SQLite sales and product work do not require a shop document or network, but cloud sync remains queued until this owner document and deployed rules exist.

## Local-first behavior

Expo SQLite is the local source of truth. Firebase Auth persistence uses AsyncStorage on native; Firestore does not act as the local sales database. Product, category, sale, received-purchase, customer, supplier, expense, and stock-movement queue handlers are implemented. The current UI does not yet expose purchase, customer, supplier, expense, or report screens; customer selection in POS and product image upload/Storage integration are also unfinished.

## Rules validation

The Firebase CLI emulator configuration is checked in for rules validation. Before production, test both Firestore and Storage rules with the owner UID and a second authenticated UID, and confirm the emulator's rules compilation succeeds. The available `@firebase/rules-unit-testing` release currently declares Firebase 12 as a peer while this app uses Firebase 13, so it is intentionally not forced into the dependency tree. A rules file in this repository is not active until deployed.
