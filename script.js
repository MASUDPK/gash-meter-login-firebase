import { initializeApp } from "https://gstatic.com";
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    onAuthStateChanged, 
    signOut,
    sendPasswordResetEmail
} from "https://gstatic.com";

// এখানে আপনার Firebase Project Settings থেকে কপি করা Config বসান
const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_://firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_://appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId: "YOUR_APP_ID"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

document.getElementById("firebaseStatus").innerText = "Connected";

const loginContainer = document.getElementById("loginContainer");
const mainApp = document.getElementById("mainApp");
const loginForm = document.getElementById("adminLoginForm");
const errorMsg = document.getElementById("loginError");
const successMsg = document.getElementById("loginSuccess");

// লগইন অবস্থা চেক করা
onAuthStateChanged(auth, (user) => {
    if (user) {
        // অ্যাডমিন লগইন করা থাকলে মূল অ্যাপ দেখাবে
        loginContainer.style.display = "none";
        mainApp.style.display = "block";
    } else {
        // লগইন করা না থাকলে লগইন পেজ দেখাবে
        loginContainer.style.display = "flex";
        mainApp.style.display = "none";
    }
});

// Sign In বাটনে ক্লিক করলে
loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    errorMsg.innerText = "";
    successMsg.innerText = "";

    const email = document.getElementById("adminEmail").value;
    const password = document.getElementById("adminPassword").value;
    const btn = document.getElementById("signInBtn");
    
    btn.innerText = "Signing in...";
    btn.disabled = true;

    signInWithEmailAndPassword(auth, email, password)
        .then((userCredential) => {
            btn.innerText = "Sign In";
            btn.disabled = false;
        })
        .catch((error) => {
            btn.innerText = "Sign In";
            btn.disabled = false;
            errorMsg.innerText = "ভুল ইমেইল অথবা পাসওয়ার্ড দেওয়া হয়েছে!";
        });
});

// Forgot Password কাজ করানো
document.getElementById("forgotPasswordLink").addEventListener("click", (e) => {
    e.preventDefault();
    errorMsg.innerText = "";
    successMsg.innerText = "";
    
    const email = document.getElementById("adminEmail").value;
    if (!email) {
        errorMsg.innerText = "পাসওয়ার্ড রিসেট করতে প্রথমে উপরে আপনার ইমেইল লিখুন।";
        return;
    }

    sendPasswordResetEmail(auth, email)
        .then(() => {
            successMsg.innerText = "আপনার ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।";
        })
        .catch((error) => {
            errorMsg.innerText = "ইমেইল পাঠানো যায়নি। সঠিক অ্যাডমিন ইমেইল দিন।";
        });
});

// Logout বাটন
const logoutBtn = document.getElementById("logoutBtn");
if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
        signOut(auth);
    });
}

