export const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "https://bhabhi-thulla-api.onrender.com";

export const WEB_APP_URL =
  process.env.EXPO_PUBLIC_WEB_APP_URL?.replace(/\/$/, "") ??
  "https://bhabhi-thulla-alpha.vercel.app";

export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "AIzaSyAlKHY_uZIsBmmemPXmQL5JArTBVsfcvOA",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "bhabhi-thulla-f12f0.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "bhabhi-thulla-f12f0",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "1:206722009672:web:2e515aa0ac4053e533e67d",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "206722009672"
};

export const googleOAuth = {
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? "206722009672-5to1fbv5kk5dkk8ualmauiqp6kidnp92.apps.googleusercontent.com",
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? "206722009672-rcs4j8tgjsg2vjfknut4q918i1s9jdvk.apps.googleusercontent.com"
};

export function isGoogleConfigured(): boolean {
  return Boolean(
    isFirebaseConfigured() &&
      googleOAuth.webClientId
  );
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey
      && firebaseConfig.authDomain
      && firebaseConfig.projectId
      && firebaseConfig.appId
  );
}
