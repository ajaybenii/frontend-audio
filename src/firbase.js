import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged as firebaseOnAuthStateChanged } from 'firebase/auth';

const firebaseConfig = {
    apiKey: 'AIzaSyAi2oraf8TQpnrUUZN2sbhguDGzz2cEORE',
    authDomain: 'gulfboost-edmyst-001.firebaseapp.com',
    projectId: 'gulfboost-edmyst-001',
    storageBucket: 'gulfboost-edmyst-001.appspot.com',
    messagingSenderId: 'YOUR_SENDER_ID',
    appId: 'YOUR_APP_ID'
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const onAuthStateChanged = firebaseOnAuthStateChanged;
