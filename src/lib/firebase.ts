
'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAuth } from 'firebase/auth';


const firebaseConfig = {
  apiKey: "AIzaSyBLuUZp8H2XnFtJnvCHW9YTiOSTWBaqErA",
  authDomain: "geoclock-hv24l.firebaseapp.com",
  projectId: "geoclock-hv24l",
  storageBucket: "geoclock-hv24l.appspot.com",
  messagingSenderId: "637907156041",
  appId: "1:637907156041:web:e083b40f3adcb76ee4d398"
};

// Initialize Firebase
let app;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

const db = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);

export { app, db, storage, auth };
