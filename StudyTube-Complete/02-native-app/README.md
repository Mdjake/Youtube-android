# StudyTube Native (Android Studio project)

Ye ek **poora native Android app** hai — ExoPlayer (Media3) ke saath.
Yahi wajah hai ki video yahan chalega: `MediaPlayer`/`VideoView` YouTube ke
streams pe video render nahi karta (audio chalta hai, screen kaali), ExoPlayer karta hai.

---

## Kya-kya kaam karta hai

| Feature | Status |
|---|---|
| Search (adeel-xtech API) | Haan |
| Video list | Haan |
| Playback (ExoPlayer) | Haan |
| **Picture-in-Picture (floating player)** | Haan |
| **Resume position** (jahan chhoda wahin se) | Haan |
| Recent videos | Haan (SharedPreferences) |
| Background audio | Partly — PiP mein chalta hai. Neeche "Aage kya" dekho |

Kya **nahi** hai (baad mein add kar sakte ho):
- Study filter (Groq) — tumhara Supabase edge function call karke laga sakte ho
- Login / cloud sync
- Download to gallery
- Playlists

---

## Zarurat

- **Android Studio** (Hedgehog ya naya) — [developer.android.com/studio](https://developer.android.com/studio)
- **JDK 17** — Android Studio ke saath aata hai
- Ek Android phone (USB debugging on) ya emulator

---

## Step 1 — Project kholo

1. Zip ko extract karo → `studytube-native` folder milega
2. Android Studio kholo
3. **File → Open** → `studytube-native` folder select karo (andar ka `app` nahi, bahar wala)
4. "Trust project" pe Yes dabao

## Step 2 — Gradle sync

Neeche progress bar chalega. Pehli baar 2-5 minute lagte hain (dependencies download hoti hain).

**Agar "Gradle wrapper not found" jaisa error aaye:**

- Android Studio ke Settings → Build, Execution, Deployment → Build Tools → Gradle
- **"Use Gradle from"** → **"Specified location"** ke bajaye **"gradle-wrapper.properties file"** rakho
- Ya phir: `gradle.properties` ke saath wali settings default chhod do aur **File → Sync Project with Gradle Files** dabao

Agar phir bhi na chale, sabse aasan raasta:
1. Android Studio mein **New Project → Empty Views Activity** banao (package naam `com.studytube.app`)
2. Us project mein is zip ka `app/src/main` folder copy karke paste karo
3. `app/build.gradle` ki `dependencies` copy kar do

## Step 3 — Phone pe chalao

1. Phone mein **Developer options → USB debugging** on karo
2. USB se jodo, phone pe "Allow" dabao
3. Android Studio ke top pe device select karo → **Run ▶** dabao

App khulega. Search karo (jaise "photosynthesis class 10"), video pe tap karo.
Video chalte waqt **Home** dabao → floating PiP window aayegi.

## Step 4 — APK banao (doston ko bhejne ke liye)

1. **Build → Generate Signed Bundle / APK**
2. **APK** chuno → Next
3. **Create new…** (keystore pehli baar)
   - Key store path: koi bhi jagah, file naam `studytube.jks`
   - Password: yaad rakhna
   - Alias: `studytube`
   - Validity: 10000
   - Fill kar do baaki
4. Next → **release** chuno → **Create**
5. APK yahan milega: `app/release/app-release.apk`

**Keystore sambhal ke rakho** — future updates isi se sign honge. Kho gaya to users ko
app uninstall karke dobara install karna padega.

---

## Code kahan hai

```
app/src/main/java/com/studytube/app/
    MainActivity.java    -> search screen + list
    PlayerActivity.java  -> ExoPlayer + PiP + resume
    Api.java             -> network (search + stream URL)
    History.java         -> resume position + recent videos
    VideoAdapter.java    -> RecyclerView adapter

app/src/main/res/
    layout/activity_main.xml
    layout/activity_player.xml
    layout/item_video.xml
    values/colors.xml, strings.xml, themes.xml
```

## API badalni ho to

`Api.java` ke top pe do line hain:

```java
private static final String SEARCH_API = "https://adeel-xtech-apis.vercel.app/api/ytsearch?q=";
private static final String STREAM_API = "https://ytdlp-ten.vercel.app/yt?dl=";
```

Apna backend lagana ho to yahan badal do.

---

## Aage kya add kar sakte ho

**1. Background audio + notification (asli background play)**

Abhi ExoPlayer activity ke andar hai — PiP mein chalta hai, par app band karne pe rukta hai.
Iske liye `MediaSessionService` chahiye:

- `app/build.gradle` mein `androidx.media3:media3-session` already hai
- `PlaybackService extends MediaSessionService` banao
- Manifest mein service declare karo (`foregroundServiceType="mediaPlayback"`)
- Activity se `MediaController` se connect karo

Isse notification mein play/pause aa jayega aur screen band hone pe bhi audio chalta rahega.

**2. Study filter (Groq)**

Search ke baad har video ka title Groq ko bhejo (tumhara Supabase edge function
`/check` endpoint wahi karta hai). Jo `is_study: false` aaye, list se hata do.

**3. Login + cloud sync**

Supabase ka Java/Kotlin client (ya seedha REST calls) use karo. Tumhare project mein
tables already bane hue hain (`st_history`, `st_user_data`).

**4. Download to gallery**

ExoPlayer ka `DownloadManager` (Media3) use karo, ya stream URL ko
`MediaStore` mein save karo — wahi tarika jo WebView app mein `DownloadBridge.java` karta tha.

---

## Ek baat yaad rakhna

Ye app **third-party APIs** pe depend karta hai (adeel-xtech, ytdlp-ten). Agar woh band ho
jayein to search ya video nahi chalega — code ki galti nahi hogi. Apna backend lagana
lambi race mein behtar hai.
