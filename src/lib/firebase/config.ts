// src/lib/firebase/config.ts
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);
// Garanta que a região aqui ("southamerica-east1") é a mesma da sua Cloud Function
const functions = getFunctions(app, "southamerica-east1");

// --- CORREÇÃO APLICADA AQUI ---
// Removemos a verificação '&& window.location.hostname === "localhost"'
if (process.env.NODE_ENV === "development" && typeof window !== 'undefined') {
  console.log("DEV Mode Detected - Attempting Emulator Connection..."); // Log para confirmar
  try {
    connectAuthEmulator(auth, "http://localhost:9099");
    connectFirestoreEmulator(db, "localhost", 8080);
    console.log("Attempting to connect to Functions emulator on localhost:5001"); // Log para confirmar
    connectFunctionsEmulator(functions, "localhost", 5001);
    console.log("Successfully connected to Firebase emulators"); // Log para confirmar
  } catch (e) {
    console.error("Error connecting to Firebase emulators. Ensure they are running.", e);
  }
}

export { app, auth, db, functions };
