
'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAuth } from 'firebase/auth';


const firebaseConfig = {
  "projectId": "geoclock-hv24l",
  "appId": "1:637907156041:web:e083b40f3adcb76ee4d398",
  "storageBucket": "geoclock-hv24l.firebasestorage.app",
  "apiKey": "AIzaSyBLuUZp8H2XnFtJnvCHW9YTiOSTWBaqErA",
  "authDomain": "geoclock-hv24l.firebaseapp.com",
  "measurementId": "",
  "messagingSenderId": "637907156041"
};


// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

const db = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);

export { app, db, storage, auth };
