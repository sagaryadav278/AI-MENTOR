# AI Study Mentor

## Run locally

Install Node.js 20.6 or newer. Copy `.env.example` to `.env`, then fill in
the values described below. In PowerShell:

```text
Copy-Item .env.example .env
notepad .env
node --env-file=.env server.mjs
```

Then open `http://localhost:4173`. The signup/login page is the home page and
the dashboard is served at `/dashboard.html`.

## Firebase Authentication

The app uses the Firebase project configured in `firebase.js`. In Firebase
Console, enable **Authentication → Sign-in method → Email/Password** and ensure
`localhost` is an authorized domain. Signup, login, and password reset use that
Firebase project. Signup sends an email verification link; after verifying,
the learner can log in to open the dashboard. The dashboard redirects
signed-out visitors to the login form. Password reset emails are sent by
Firebase Authentication.

Firebase App Check uses the reCAPTCHA v3 site key in `firebase.js` on deployed
hosts. The local `localhost` preview skips App Check initialization; if App
Check enforcement is enabled for the Firebase services, use a registered
debug token or a separate development Firebase project for local testing.
Register deployed hosts and the matching reCAPTCHA v3 **secret key** in
**Firebase Console → App Check → Apps**. Keep the secret key in Firebase
Console only; never put it in client code or share it in chat. If the account
has not verified its email, use the verification link sent during signup
before logging in.

## Personal dashboard records

Enable **Firestore Database** for the same Firebase project and publish the
included `firestore.rules` in Firebase Console under **Firestore Database →
Rules**. Without Firestore and these rules, dashboard records cannot load or be
saved.

Each account stores its profile at `users/{uid}` and its schedule, grades,
study sessions, task completions, and one daily visit record in subcollections
under that account. Opening the dashboard while signed in records one visit
per calendar day; the streak shows consecutive visit days and the total days
visited. The **Tasks completed** dashboard card opens the class activity and
completion page; the **All activities** link in the dashboard task section
opens the same page. **Homework** in the sidebar jumps to that dashboard
section. Completing an activity updates the student's completion record and is
reflected in the dashboard task list and completion count.

For Class 12, Physics, Chemistry, and Mathematics quizzes share one daily task.
A score of at least 5 is completed only after **Submit task** saves the result
to `users/{uid}/dailyTests/{YYYY-MM-DD}`. Publish the current `firestore.rules`
for this save to succeed.

Open **Grades** or choose **Add exam & analyze** on the dashboard to record an
exam name, date, and marks for each subject. Exam results are stored under the
signed-in student's own `users/{uid}/grades` records. The Grades page compares
subject averages using earned marks versus available marks and highlights the
strongest and lowest-scoring subjects. Publish the updated `firestore.rules`
to allow saving the exam details.

Study activities are stored in the top-level `studyTasks` collection and
filtered to the exact class saved in each student's profile. Publishers
select Physics, Chemistry, or Mathematics for each activity. In **Firebase
Console → Firestore Database → Data**, create an `admins` collection with a
document whose ID is the publisher's Firebase Authentication UID. The document
contents can be empty. Only these verified accounts can publish activities
from the class activity page opened by the dashboard's **Tasks completed**
card; students can only read activities for their profile class and save their
own completion status in `users/{uid}/taskCompletions`. The activity page uses
the class saved in the student's profile and the selected subject to show
matching papers and activities. Selecting **Physics** or **Chemistry** opens
the supplied 10-question quiz for a Class 12 profile (Electric Charges and
Fields for Physics; Chemistry draws 10 shuffled questions from its original
150-question bank and saves each student's question history in Firestore, so
questions are not repeated until the bank is exhausted and a new round begins.
Papers for other classes or subjects must be published for the matching class
and subject. Each quiz shows its score and correct answers after all questions
have been answered.
Students should set their class on **My profile** using the same class label
you assign when publishing activities. Never grant admin access based only on
a client-side setting.

The rules allow users to access only their own profile, quiz progress, task
completion, schedule, grade, study-time, and visit records. Schedule entries, grades, and
study minutes added on the dashboard are saved to Firestore and restored on
the next login.

Use **Schedule** in the sidebar to add dated study sessions, set reminder
lead-times, and remove sessions from your account. At the selected reminder
time, the open schedule page displays an in-page popup and plays a beep; system
notifications also appear when browser permission is granted. Keep the schedule
page open for reminders; this website does not send background push
notifications after the page is closed. Publish
the current `firestore.rules` for schedule reads and writes, including the
session date and reminder fields.

Open **Settings** from the sidebar for help articles, account details, and
information about the study tools. Verified students can submit suggestions,
bug reports, and other feedback. Sending feedback opens Gmail's compose page
with a prefilled draft addressed to
`sagaryadavsy2008@gmail.com`; the student reviews and sends the draft there.

The **My profile** page saves the learner's name, class, school, student ID,
and bio to that same user-owned profile document. Profile photos are uploaded
to Firebase Storage. Enable Storage and publish `storage.rules` in Firebase
Console before using photo uploads; publish the updated `firestore.rules` for
the additional profile fields. The name is prefilled from Firebase
Authentication using the signup name, and the email comes from the signed-in
account. Passwords are never copied into profile data.

## Gemini AI Mentor

The dashboard's AI Mentor shortcut opens `ai-mentor.html`. The server sends
chat prompts and supported PDF, text, image, audio, and video attachments to
Gemini using the model in `GEMINI_MODEL` (default: `gemini-2.5-flash`). Voice
recordings are sent as audio attachments. Attachments are limited to 8 files
and 14 MB total per message. Office documents such as Word and PowerPoint files
are not supported; export them to PDF first.

Set `GEMINI_API_KEY` in `.env` to a key created for the Gemini API. Set
`FIREBASE_API_KEY` to the `apiKey` value in `firebase.js`. The server checks
the Firebase ID token and verified-email status before calling Gemini. Keep
the Gemini key only in `.env`; never put it in HTML or browser JavaScript.
The `.env` file is ignored by Git.

Prompts and attachments are sent to Google's Gemini API. Chat messages are
saved to the signed-in user's `users/{uid}/chatHistory` collection and shown
in the AI Mentor sidebar; attachment contents are not saved. Publish the
included Firestore rules for chat history to persist. Avoid sending sensitive
material. The local server accepts chat requests only from its own localhost
origin and limits request frequency.

If a Gemini key was pasted into a chat or shared elsewhere, revoke it and
create a replacement before configuring `.env`.

The Firebase web API key identifies the project and is intended to be used in a
browser. Configure Firebase Authentication's email-enumeration protection and
password policy in Firebase Console before production use. The dashboard HTML
is still a static file, so do not put confidential information in its markup.
Firestore Security Rules protect stored records; protect any future private
collections with rules as well.
