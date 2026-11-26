
# Livy - Your Life, Your Little Space

**Livy** is an offline-first personal lifestyle, wellness, and productivity Android application built with **React Native (Expo SDK 58)** and **SQLite**, paired with a **Node.js / Express / MySQL** REST API (`livy-backend`) and **zero-knowledge AES-256 encrypted Google Drive backup & restore**.

---

## Live Deployment

- **Production Android APK (EAS Build):** [Download Livy Android APK](https://expo.dev/artifacts/eas/0dwGCxif_Hp9kyEmnTDU_63TMbpMr4ji-ElCuFBVOhk.apk)
- **Android Package Identifier:** `com.kanugantiharipriya.livy`
- **Platform:** Android (Standalone Production `.apk`)

> **Direct APK Installation Note:** Enable **Install from Unknown Sources** for your browser or file manager when prompted on your Android device.

---

## Key Features

### 1. Offline-First Storage (`expo-sqlite`)
- User accounts, transactions, tasks, diary moments, important dates, cycle logs, and private vault files are stored locally in SQLite (`livy.db`).
- The application works without an internet connection.

### 2. AES-256 Encrypted Google Drive Backup & Restore

- Encrypts all offline records and Base64-encoded Vault documents on-device using a random 8-byte cryptographic salt (`expo-crypto`) and **AES-256** (`crypto-js`) before uploading to a dedicated `Livy Backups` folder in Google Drive.
- Uses Google OAuth 2.0 with PKCE (`expo-auth-session`) and the minimal `drive.file` scope.
- Includes show/hide eye toggles on the secret encryption passphrase input in both **Encrypt & Back Up** and **Decrypt & Restore** modals.

### 3. Personal Space Modules

- **Dashboard (`HomeScreen`):** Overview of wallet balance, pending tasks, and upcoming events.
- **Money Tracker (`MoneyScreen`):** Income and expense logging, keyword search, category filters, and balance summary.
- **Task Manager (`TasksScreen`):** Daily checklist with task completion toggles and bulk clearing for completed items.
- **Moments (`MomentsScreen`):** Private personal diary and mood journal.
- **Important Days (`EventsScreen`):** Tracker for birthdays, anniversaries, and milestones.
- **Cycle & Wellness Tracker (`CycleScreen`):** Gender-aware tracker for female profiles logging cycle dates, flow intensity, symptoms, and mood.
- **Private Document Vault (`VaultScreen`):** Secure local storage for personal PDFs and images with preview and sharing support.

---

## Encrypted Google Drive Backup & Restore Guide

Because **Livy** is an offline-first application, all records live inside your phone's local SQLite database (`livy.db`) rather than on a remote server. Your Google Drive backup acts as your encrypted personal cloud vault.

### 1. How to Create a Backup

1. Open the **Profile** tab in Livy and tap **Back Up Now** under **Google Drive Backup**.
2. Enter a **Secret Encryption Passphrase** (minimum 4 characters; tap the eye icon to verify your spelling).
3. Tap **Continue with Google Drive** and sign in with your Google account.
4. Livy serializes your profile, transactions, tasks, diary entries, events, cycle logs, and Vault documents, encrypts the bundle with **AES-256**, and uploads `livy_encrypted_backup.enc` to a `Livy Backups` folder in your Google Drive.

> **Important:** Your passphrase is never saved on your phone or in Google Drive. Remember the exact passphrase used for each backup. Without it, the encrypted file cannot be decrypted.

### 2. Reinstalling the App & Restoring Data on a Fresh Device

If you **uninstall Livy** or switch to a **new Android phone**, Android removes the local SQLite database (`livy.db`). Because the login screen checks the local database, signing in directly on a fresh install will report that no local account exists yet.

Follow these two steps to recover everything:

**Step 1: Create a Local Account First**

1. Open the newly installed app.
2. Tap **Create Account** on the login screen.
3. Register a local profile (name, gender, email, and password).
4. Sign in to Livy.

**Step 2: Decrypt & Restore from Google Drive**

1. Go to the **Profile** tab and tap **Restore** under **Google Drive Backup**.
2. Enter the **exact secret encryption passphrase** you used when creating the backup (use the eye icon to verify it).
3. Tap **Download & Restore Backup** and sign in with the same Google account that holds your `Livy Backups` folder.
4. Livy downloads `livy_encrypted_backup.enc`, decrypts it locally on your phone, and restores all your transactions, tasks, diary moments, important days, cycle logs, and Vault documents.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Mobile App (`livy-mobile`)** | React Native `0.88.1`, Expo SDK `~58.0.25`, React `19.3.0`, React Navigation `v7` |
| **Offline Persistence** | `expo-sqlite`, `@react-native-async-storage/async-storage`, `expo-file-system` |
| **Cryptography & Auth** | `expo-crypto`, `crypto-js` (AES-256), `expo-auth-session`, `expo-web-browser` |
| **UI & Media** | `@expo/vector-icons`, `@expo-google-fonts/playfair-display`, `@expo-google-fonts/plus-jakarta-sans`, `expo-linear-gradient`, `react-native-svg`, `expo-document-picker`, `expo-sharing` |
| **Backend API (`livy-backend`)** | Node.js, Express `^4.19.2`, MySQL (`mysql2` `^3.11.0`), `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `multer` |
| **Build & Deployment** | Expo Application Services (EAS CLI Android production build) |

---

## Repository Structure

```text
Livy/
├── README.md
├── .gitignore
│
├── livy-mobile/                        # Offline-first Expo React Native Android app
│   ├── App.js                          # Root component, font loader & navigation container
│   ├── app.json                        # Expo config, Android package & reversed OAuth URI scheme
│   ├── eas.json                        # EAS Build profiles (development, preview, production)
│   ├── index.js                        # Expo entry point
│   ├── package.json
│   ├── assets/                         # Adaptive Android icon and app icon assets
│   │
│   └── src/
│       ├── components/
│       │   ├── LivyLogo.js             # Custom SVG Livy brand logo
│       │   └── LivyTopNav.js           # Unified top header bar with monogram avatar
│       │
│       ├── constants/
│       │   └── theme.js                # Color palette, spacing & border radius tokens
│       │
│       ├── context/
│       │   └── AuthContext.js          # Local user session & authentication state
│       │
│       ├── database/
│       │   └── db.js                   # SQLite schema initialization & CRUD helpers
│       │
│       ├── navigation/
│       │   └── MainTabNavigator.js     # Gender-conditional bottom tabs & stack screens
│       │
│       ├── screens/
│       │   ├── SplashScreen.js
│       │   ├── OnboardingScreen.js
│       │   ├── LoginScreen.js
│       │   ├── RegisterScreen.js
│       │   ├── HomeScreen.js
│       │   ├── MoneyScreen.js
│       │   ├── TasksScreen.js
│       │   ├── MomentsScreen.js
│       │   ├── EventsScreen.js
│       │   ├── CycleScreen.js
│       │   ├── VaultScreen.js
│       │   └── ProfileScreen.js        # Profile editor & AES-256 Google Drive Backup/Restore
│       │
│       └── services/
│           ├── api.js                  # Offline API adapter backed by local SQLite
│           └── googleDriveBackup.js    # PKCE Google OAuth 2.0, AES-256 cipher & Drive sync
│
└── livy-backend/                       # Companion Node.js + Express + MySQL REST API
    ├── server.js                       # Express server entry point & route registration
    ├── package.json
    │
    ├── config/
    │   └── db.js                       # MySQL2 connection pool
    │
    ├── controllers/
    │   ├── authController.js
    │   ├── documentController.js
    │   ├── eventController.js
    │   ├── memoryController.js
    │   ├── moneyController.js
    │   ├── periodController.js
    │   └── taskController.js
    │
    ├── middleware/
    │   ├── authMiddleware.js            # JWT Bearer token verification
    │   └── uploadMiddleware.js          # Multer file upload configuration
    │
    └── routes/
        ├── authRoutes.js
        ├── documentRoutes.js
        ├── eventRoutes.js
        ├── memoryRoutes.js
        ├── moneyRoutes.js
        ├── periodRoutes.js
        └── taskRoutes.js
```

---

## Database Schema Overview

Both the local SQLite database (`livy.db`) and the companion MySQL database (`livy_db`) organize records per `user_id`:

| Table | Fields |
| :--- | :--- |
| **`users`** | `id`, `full_name`, `email`, `password_hash`, `gender`, `created_at` |
| **`transactions`** | `id`, `user_id`, `title`, `amount`, `type` (`income` / `expense`), `category`, `date`, `notes` |
| **`tasks`** | `id`, `user_id`, `title`, `due_date`, `priority`, `completed` |
| **`memories`** | `id`, `user_id`, `title`, `content`, `mood`, `date` |
| **`events`** | `id`, `user_id`, `title`, `event_date`, `category`, `notes` |
| **`period_logs`** | `id`, `user_id`, `start_date`, `end_date`, `flow_intensity`, `symptoms`, `mood`, `notes` |
| **`documents`** | `id`, `user_id`, `title`, `category`, `file_uri` / `file_path`, `mime_type`, `created_at` |

---

## Local Setup & Build Instructions

### Prerequisites

- **Node.js:** `v18+` and npm
- **Expo CLI / EAS CLI:** Install EAS CLI using `npm install -g eas-cli`
- **MySQL `8.0+`:** Only required if running `livy-backend`

### 1. Run the Mobile App (`livy-mobile`)

```bash
cd livy-mobile
npm install
npx expo start
```

Press **`a`** to run on an Android emulator or connected device.

> **Note:** Google Drive OAuth 2.0 requires a standalone EAS `.apk` build because Google validates the Android package name `com.kanugantiharipriya.livy` and SHA-1 signing certificate.

### 2. Build a Production Android APK

```bash
cd livy-mobile
eas build -p android --profile production
```

### 3. Run the Companion Backend (`livy-backend`)

```bash
cd livy-backend
npm install
```

Create a `.env` file inside `livy-backend/`:

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=livy_db
JWT_SECRET=your_jwt_secret_key
```

Start the server:

```bash
npm run dev
```

---

## License & Author

- **License:** See [`livy-mobile/LICENSE`](livy-mobile/LICENSE)
- **Author:** **Haripriya Kanuganti** — [@KanugantiHaripriya](https://github.com/KanugantiHaripriya)
