# DevTube — Android APK

Ye folder aapke React (Vite) frontend ko ek asli Android app banata hai.
Gradle ki zarurat nahi — APK seedha `aapt2` + `javac` + `d8` + `apksigner` se banta hai.

## Ye kaam kaise karta hai

```
WebView  ->  http://127.0.0.1:<port>/   (app ke andar chhota HTTP server)
                 |
                 |-- /                -> assets/www/index.html  (aapka React build)
                 |-- /assets/*.js     -> bundled JS
                 |-- /api/yt/*        -> backend pe proxy (search, video, channel...)
```

Local server (`MiniServer.java`) ki wajah se:

- WebView ko **same origin** milta hai — CORS ka koi error nahi.
- `file://` ki pabandiyaan nahi (ES modules, fetch, localStorage sab theek chalte hain).
- `/api/stream` Range requests bhi handle karta hai, isliye video seek karta hai.

## Backend badalna ho to

`src/com/devtube/app/MiniServer.java` ke top pe ek line hai:

```java
public static final String BACKEND = "https://ytdlp-ten.vercel.app";
```

Apna deployed API base yahan daalo (bina trailing slash), phir dobara build karo.
`server.ts` wala Express proxy ab zaruri nahi — app khud `/api/yt/*` ko
upstream endpoints pe map kar deta hai.

## Khud build karna

```bash
# 1. frontend
npm install --legacy-peer-deps
npm run build

# 2. build output android/assets/www mein daalo
rm -rf android/assets/www && mkdir -p android/assets
cp -r dist android/assets/www

# 3. APK
cd android
ANDROID_HOME=/path/to/android-sdk ./build.sh
```

Zaroorat: JDK 17 aur Android SDK (build-tools 34.0.0 + platform android-34).

## GitHub Actions se build

Repo root mein `.github/workflows/build-apk.yml` hai. Push karo ya Actions tab se
"Run workflow" dabao — APK `DevTube-APK` artifact ke roop mein milega.
(Iske liye `android/` folder repo root mein hona chahiye.)

## Keystore — ise sambhal ke rakho

`devtube.keystore` (alias `devtube`, password `devtube123`) se APK sign hota hai.

- Isi keystore se banaya gaya APK hi purane APK ke **upar install** hoga.
- Keystore kho gaya to users ko app uninstall karke naya install karna padega.
- **Public repo mein mat daalo.** Password badalna ho to:

```bash
keytool -storepasswd -keystore devtube.keystore
```

## Play Store pe daalna ho to

1. `applicationId` badal lo (`AndroidManifest.xml` ka `package`, aur `src/` ka folder).
2. `versionCode` / `versionName` badhao har release pe.
3. Release keystore banao aur `build.sh` mein usko point karo.
4. Play Console ke liye **AAB** chahiye hota hai — uske liye `bundletool` lagega.
   APK sideload / direct share ke liye kaafi hai.
