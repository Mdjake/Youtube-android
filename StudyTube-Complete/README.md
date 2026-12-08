# StudyTube — Complete Project Package

Sab kuch ek jagah. Do versions hain, dono ka source + build ka tarika.

---

## Folder map

```
01-web-app/
    web-source/          React app ka pura source (auth, sync, study filter)
    android-wrapper/     Android WebView wrapper + build script
    StudyTube.apk        Jo abhi phone pe chalta hai

02-native-app/           Android Studio project (ExoPlayer, PiP, resume)
    StudyTubeNativeDemo.apk   Chhota demo (sirf PiP test ke liye)

03-tools/
    StudyTube_Native_APK_Colab.ipynb   Colab se APK banane ka notebook
    devtube.keystore                   Web app ki signing key
    demo.keystore                      Demo app ki signing key
```

---

## APK kis kaam ka hai

| APK | Kya hai | Chal raha? |
|---|---|---|
| `StudyTube.apk` | WebView version — login, search, study filter, download, cloud sync, history | Haan, pura kaam karta hai |
| `02-native-app` se banega APK | Native ExoPlayer version — PiP, resume | Build hota hai, PiP chalta hai |
| `StudyTubeNativeDemo.apk` | Sirf PiP test (video nahi chalta, purana MediaPlayer) | Sirf reference |

---

## Keystore — ye sabse zaruri file hai

**Web app (`devtube.keystore`)**
```
Alias     : devtube
Password  : devtube123
Store pass: devtube123
```

**Demo app (`demo.keystore`)**
```
Alias     : demo
Password  : demo12345
```

**Dhyan rakho:**
- Isi keystore se banaya APK hi purane APK ke **upar install** hota hai
- Kho gaya to users ko app uninstall karke naya install karna padega
- **Public repo mein kabhi mat daalna** — koi tumhare naam se app sign kar sakta hai
- Backup rakho: Google Drive + laptop, dono jagah

---

## 1. Web app (jo abhi chalta hai)

### Kya hai
React UI + Android WebView. Phone ke andar ek chhota HTTP server (`MiniServer.java`)
chalta hai jo website serve karta hai aur API calls aage bhejta hai.

### Rebuild kaise karo

```bash
cd 01-web-app/web-source
npm install --legacy-peer-deps
npx @tailwindcss/cli -i ./src/index.css -o ./dist/assets/index.css --minify
npx esbuild src/main.tsx --bundle --outfile=dist/assets/index.js \
    --minify --format=esm --jsx=automatic --loader:.css=empty \
    --target=es2020 --define:process.env.NODE_ENV='"production"'
# dist/index.html bhi chahiye (assets ko point karta hai)
```

Phir `dist` ko `android-wrapper/assets/www` mein copy karo aur:

```bash
cd 01-web-app/android-wrapper
ANDROID_HOME=/path/to/android-sdk ./build.sh
```

Zarurat: JDK 17 + Android SDK (build-tools 34, platform android-34).
**Gradle ki zarurat nahi** — `aapt2` + `javac` + `d8` + `apksigner` se banta hai.

### Files kahan hain

```
web-source/src/
    components/AuthGate.tsx      login/signup screen
    components/VideoPlayer.tsx   player (direct/proxy/embed modes)
    components/DownloadFab.tsx   download button
    components/MiniPlayer.tsx    mini player
    lib/config.ts                Supabase URL + edge function URL
    lib/supabase.ts              auth helpers
    lib/sync.ts                  cloud sync (history, likes, playlists)
    lib/audio.ts                 audio guard (WebView mute fix)
    services/api.ts              API calls
    context/AppContext.tsx       sara state

android-wrapper/src/com/devtube/app/
    MainActivity.java     WebView setup
    MiniServer.java       local HTTP server + API proxy
    DownloadBridge.java   download seedha gallery mein
```

---

## 2. Native app (ExoPlayer)

### Kya hai
Pura native Android — Java + Android views + Media3 ExoPlayer.
PiP aur resume position kaam karte hain.

### Kyun ExoPlayer
Android ka purana `MediaPlayer`/`VideoView` YouTube ke streams pe **video render nahi karta**
(audio chalta hai, screen kaali). ExoPlayer karta hai. Isi liye demo app fail hua tha.

### Build kaise karo — 3 tareeke

**A. Colab (Android Studio ki zarurat nahi)**
`03-tools/StudyTube_Native_APK_Colab.ipynb` upload karo → cells chalao → APK download

**B. Android Studio**
`02-native-app` folder kholo → Gradle sync → Run

**C. GitHub Actions**
Repo mein zip + workflow file daalo → Actions se APK artifact

### Ek zaruri fix jo pehle se lagi hui hai

`app/build.gradle` mein ye block hai — iske bina build fail hota hai:

```gradle
configurations.all {
    resolutionStrategy {
        force 'org.jetbrains.kotlin:kotlin-stdlib:1.8.22'
        force 'org.jetbrains.kotlin:kotlin-stdlib-jdk7:1.8.22'
        force 'org.jetbrains.kotlin:kotlin-stdlib-jdk8:1.8.22'
    }
}
```

Kyun: Media3 purani Kotlin libraries kheench laata hai, aur "Duplicate class" error aata hai.

---

## 3. Backend

### Supabase
- Project: tumhara `jee-syllabus` project
- Region: **ap-south-1 (Mumbai)**
- Edge function: `studytube` (search + Groq filter + signup)

**Tables:**
```
st_history           watch history (position ke saath)
st_user_data         likes, watch later, subscriptions, dislikes, search history, playlists
st_playlists         (alternate structure, abhi use nahi ho raha)
st_playlist_items    (alternate structure, abhi use nahi ho raha)
st_downloads         download records
st_study_verdicts    Groq ka study/no-study cache
st_search_cache      search results cache (12 ghante)
st_config            API keys (sirf service role padh sakta hai)
st_profiles          user profiles
```

### Bahar ki APIs
```
Search  : https://adeel-xtech-apis.vercel.app/api/ytsearch?q=
Stream  : https://ytdlp-ten.vercel.app/yt?dl=
Groq    : https://api.groq.com (edge function ke andar se)
```

**Dhyan:** ye dono third-party hain. Band ho jayein to search/video nahi chalega.
Apna backend lagana lambi race mein behtar hai.

---

## 4. Abhi kya baaki hai

| Kaam | Detail |
|---|---|
| **PiP timing bug** | Pehli baar Home dabane pe PiP nahi khulta. Fix: `setPictureInPictureParams()` ko `onCreate()` mein call karo, `isPlaying()` ki jagah `getPlayWhenReady()` use karo, aur autoEnter ke saath manual `enterPictureInPictureMode()` mat bulao |
| Study filter native mein | Search ke baad Groq se check — edge function ka `/check` endpoint use karo |
| Login + sync native mein | Supabase REST calls |
| Download native mein | Media3 `DownloadManager` ya MediaStore |
| Playlists | Tables bane hue hain, code nahi |
| Background audio | `MediaSessionService` chahiye (README mein steps hain) |

---

## 5. Do cheezein jo bhoolni nahi

**1. Groq key rotate karo** — woh ek baar chat mein aa gayi thi.
`console.groq.com/keys` → nayi banao → `st_config` table mein update karo.

**2. `app.py` se hardcoded YouTube key hatao** — tumhare `Ytdlp` repo mein
`YOUTUBE_API_KEY` seedha code mein likhi hai aur repo public hai.
`os.environ["YOUTUBE_API_KEY"]` use karo.

---

## 6. Study filter kaise kaam karta hai

```
Search API -> videos aayin
     |
     v
Har video ka title + channel Groq ko bheja
     |
     v
Groq: {"is_study": true/false}
     |
     v
Sirf study videos user ko dikhti hain
     + verdict database mein cache hota hai (dobara paisa na lage)
```

Agar Groq fail ho jaye to **kuch bhi nahi dikhta** — jaan-boojh ke aisa rakha hai,
warna kachra aa jata hai.

---

## Credits

Developer Saif
