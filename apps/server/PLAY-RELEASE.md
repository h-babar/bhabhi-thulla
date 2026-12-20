# Play review • 7.6.0 (48)

The Android release targets API 36 and ARM64. Use the signed .aab in Play Console for internal testing. Keep release keys, Android Firebase configuration and service credentials outside source control. Copy the Android native changes from the local Android project when rebuilding. The deployment mirror excludes the generated native project.

## Store declarations for the publisher to review

- Privacy policy https://bhabhi-thulla-api.onrender.com/privacy
- Account removal https://bhabhi-thulla-api.onrender.com/delete-account
- Terms https://bhabhi-thulla-api.onrender.com/terms
- Community rules https://bhabhi-thulla-api.onrender.com/community
- Audience 13–15, 16–17 and 18+. Decide regional availability with local age requirements in mind. The Android age screen is self-declared. Ages 13–17 have local practice only. Review the adult stakes feature and simulated gambling questions based on the actual game. Never promise a specific IARC rating.
- Disclose online interactions, text, voice, public player profiles, virtual stakes and randomized virtual rewards. No deposits, cash-out, real prizes, advertising or real-money purchases in this release.
- Review Data safety against the final SDK list. Include sign-in name, email, user ID, photo, optional country, gameplay, interactions, support and chat content, push identifiers and optional diagnostic data. Assess transient voice, IP processing and peer sharing. Verify all collection and sharing choices in the console. Do not assume that notification tokens, voice transport or diagnostics are exempt.
- Review server URLs and give Google a working adult reviewer access path. Test account deletion with a disposable account. The public web link starts an email request and requires manual verification. Delete associated Firebase identity in the Firebase console if client-side deletion could not complete.
- Add the Google Play app signing certificate fingerprints to the Firebase Android registration. Test a build installed from Play, including Google login and account recovery on a second phone.

## Optional integrations

- Use the matching Android google-services.json under android/app before building to enable the optional Firebase Gradle plugins. Crashlytics collection defaults off. Validate consent and crash ingestion on an internal track before enabling for users.
- Link Play Integrity to the correct cloud project, enable its API and configure a restricted service credential as a Render secret file. Set GOOGLE_APPLICATION_CREDENTIALS to the file path and PLAY_PROJECT_NUMBER to the linked project number. Integrity checks are advisory for signed-in sessions. No automatic bans.
- MIN_ANDROID_BUILD and LATEST_ANDROID_BUILD are integer version codes and default to 0. Only enable after rollout. Check availability by device and region before forcing an update.
- Practice a maintenance window in Settings → Support centre → Admin dashboard. Pause new matches and let current ones finish before upgrades. Watch for remaining players before deployment.
- Confirm the Codex backup automation runs on this PC. backup.ps1 stores the last 14 successful encrypted archives under LocalAppData/ThullaPrivate. Keep the original Windows account and encryption key available. A machine failure may render the copies unusable.
- Run node load-local.mjs from apps/server after building. This local guest matchmaking test is a short synthetic workload. It does not establish hosted capacity or test real Neon writes. Check the signed AAB with verification/check-elf.ps1 and on a 16 KB device.
