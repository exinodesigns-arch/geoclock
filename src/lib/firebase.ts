
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';
import { getAuth, type Auth } from 'firebase/auth';


const firebaseConfig = {
  "projectId": "geoclock-hv24l",
  "appId": "1:637907156041:web:e083b40f3adcb76ee4d398",
  "storageBucket": "geoclock-hv24l.firebasestorage.app",
  "apiKey": "AIzaSyBLuUZp8H2XnFtJnvCHW9YTiOSTWBaqErA",
  "authDomain": "geoclock-hv24l.firebaseapp.com",
  "measurementId": "",
  "messagingSenderId": "637907156041"
};


// Initialize Firebase for SSR
let app: FirebaseApp;
let db: Firestore;
let storage: FirebaseStorage;
let auth: Auth;

if (!getApps().length) {
    app = initializeApp(firebaseConfig);
} else {
    app = getApp();
}

db = getFirestore(app);
storage = getStorage(app);
auth = getAuth(app);


export { app, db, storage, auth };
