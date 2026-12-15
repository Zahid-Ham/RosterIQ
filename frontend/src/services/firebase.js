import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { setAuthTokenProvider } from './api.js';

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

export const auth = getAuth(app);

let signInPromise = null;

export async function ensureAuthenticated() {
    await auth.authStateReady();

    if (auth.currentUser) {
        return auth.currentUser;
    }

    if (!signInPromise) {
        signInPromise = signInAnonymously(auth)
            .then((credential) => credential.user)
            .finally(() => {
                signInPromise = null;
            });
    }

    return signInPromise;
}

export function initializeFirebaseAuth() {
    setAuthTokenProvider(async () => {
        const user = await ensureAuthenticated();
        return user.getIdToken();
    });

    return ensureAuthenticated();
}
