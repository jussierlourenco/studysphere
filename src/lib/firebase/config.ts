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
const functions = getFunctions(app, "southamerica-east1"); // Mantenha a região

console.log("--- FORÇANDO CONEXÃO COM EMULADORES (usando 127.0.0.1) ---");

try {
  // --- MUDANÇA AQUI ---
  console.log("Conectando Auth Emulator -> 127.0.0.1:9099");
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });

  // --- MUDANÇA AQUI ---
  console.log("Conectando Firestore Emulator -> 127.0.0.1:8080");
  connectFirestoreEmulator(db, "127.0.0.1", 8080);

  // --- MUDANÇA AQUI ---
  console.log("Conectando Functions Emulator -> 127.0.0.1:5001");
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);

  console.log("--- Conexão com Emuladores (tentativa) concluída ---");
} catch (e) {
  console.error("--- ERRO ao conectar com Emuladores ---", e);
}

export { app, auth, db, functions };
