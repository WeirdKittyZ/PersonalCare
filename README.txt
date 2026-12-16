PERIOD TRACKER - iPHONE WEB APP: how to set it up
==================================================

What's in this folder
---------------------
index.html, app.css, app.js,     the app itself (upload these to GitHub)
store.js, importers.js, sw.js,
manifest.webmanifest, icons/
README.txt                       this guide (no need to upload)
PROJECT_SUMMARY.txt              the project plan (no need to upload)

None of these files contain your personal data.


STEP 1 - Put the app on GitHub Pages (one time, on the PC)
----------------------------------------------------------
GitHub Pages is a free website service. It only hands out copies of the
app. It never sees anything you log.

1. Go to github.com and sign up (free).
   Tip: your username becomes part of the app's address
   (https://USERNAME.github.io/...), so pick one you're happy with.
2. Click "+" (top right) > New repository.
   - Repository name: period
   - Public (needed for free GitHub Pages - it only shows the empty app code)
   - Click "Create repository".
3. On the next page click "uploading an existing file".
4. Open D:\Personal\Code\period\web_app in File Explorer, select
   index.html, app.css, app.js, store.js, importers.js, sw.js,
   manifest.webmanifest and the icons folder, and drag them into the
   browser window. Wait until they are all listed, then click
   "Commit changes".
5. Click Settings (top of the repository) > Pages (left side).
   Under "Build and deployment": Source = Deploy from a branch,
   Branch = main, folder = / (root). Click Save.
6. Wait 1-2 minutes and refresh. The page shows your address, e.g.
   https://USERNAME.github.io/period/


STEP 2 - Install it on the iPhone
---------------------------------
1. On the iPhone, open that address in SAFARI (not Chrome).
2. Tap the Share button > "Add to Home Screen" > Add.
3. From now on, always open the app from its Home Screen icon.
   (The Home Screen app keeps its own data, separate from Safari.)


STEP 3 - Move your history from the PC
--------------------------------------
1. PC app: Import / Export > Save Backup File. Save it in iCloud Drive
   (or send it to yourself, e.g. by AirDrop or email, and "Save to Files").
2. iPhone app: More > Restore from backup > pick that file.


Using it day to day
-------------------
- Today tab: Period Started / Ended Today, PMS Today, Add Past Period,
  and the calendar (tap a day to log it, swipe to change month).
- "Why?" on the Next Period card explains how the date was worked out.
- History tab: tap a period to edit or delete it.
- When you mark a period as ended, the app reminds you to back up.
  Tap "Back up now" > "Save to Files" (e.g. iCloud Drive > Period Tracker).
  An iPhone web app can't save files on its own - one tap is always needed.
- More > App lock: optional 4-digit passcode (keeps casual eyes out; it
  does not encrypt data; if forgotten, the app must be reset and restored
  from a backup).

Note: the two "Craving" tags (🍫 and 🍔) share the same name, so tapping
one lights up both. Rename one in the PC app's code if you ever want to
tell them apart.


Privacy, in short
-----------------
- Your data is saved only inside the app on your iPhone.
- The app can't connect to the internet: a security rule inside it blocks
  every connection, so it can't send anything anywhere.
- Internet is only used to install it, and to fetch a new version of the
  app's code. While online, iPhone may quietly check now and then whether
  a newer version exists (this sends no data about you). A new version is
  only used after you tap More > Update ready > Update now.
- Deleting the Home Screen icon deletes the app's data, so keep backups.


Updating the app later
----------------------
When Claude changes the app: upload the changed files to the same GitHub
repository (Add file > Upload files, same as before - they replace the old
ones). sw.js must have a new VERSION number. Then on the iPhone, while
online: More > Check for update > Update now.


Test plan (please try once after installing)
--------------------------------------------
1. Airplane Mode on: the app opens and works, and new entries are saved.
2. Back up to Files, delete something, Restore: it's back.
3. Safari clearing test: Settings > Apps > Safari > Clear History and
   Website Data, then open the app in Airplane Mode. Does your data
   survive? Write the result in PROJECT_SUMMARY.txt (section 8).
