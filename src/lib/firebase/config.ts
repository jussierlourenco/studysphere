// src/lib/firebase/config.ts
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth"; // Remova connectAuthEmulator
import { getFirestore } from "firebase/firestore"; // Remova connectFirestoreEmulator
import { getFunctions } from "firebase/functions"; // Remova connectFunctionsEmulator

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Inicializa o Firebase (normalmente)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);
// Inicializa Functions, apontando para a região onde você fez deploy
const functions = getFunctions(app, "southamerica-east1"); // Mantenha a região correta

// --- REMOVEMOS TODO O BLOCO DE CONEXÃO COM EMULADORES ---
// O SDK agora usará automaticamente as configurações do firebaseConfig
// para se conectar aos serviços na nuvem.

console.log("Firebase SDK configurado para conectar à NUVEM."); // Log para confirmar

export { app, auth, db, functions };