
'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';


const firebaseConfig = {
  "projectId": "geoclock-hv24l",
  "appId": "1:637907156041:web:e083b40f3adcb76ee4d398",
  "storageBucket": "geoclock-hv24l.appspot.com",
  "apiKey": "AIzaSyBLuUZp8H2XnFtJnvCHW9YTiOSTWBaqErA",
  "authDomain": "geoclock-hv24l.firebaseapp.com",
  "measurementId": "",
  "messagingSenderId": "637907156041"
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

export { app, db, storage };
