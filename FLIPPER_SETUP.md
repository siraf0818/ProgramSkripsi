# Flipper Setup Guide for Memory Leak Debugging

This guide explains how to use Flipper with your React Native project for debugging memory leaks.

## Setup Complete ✓

Your project has been configured with Flipper support. The following changes were made:

### 1. **Dependencies Added** (package.json)
- `react-native-flipper` - JavaScript bridge to Flipper
- `flipper` - Core Flipper plugin
- `flipper-plugin-memory` - Memory profiling plugin
- `flipper-plugin-network` - Network debugging plugin

### 2. **Android Configuration** (android/app/build.gradle)
- Added Flipper Gradle dependencies (debug only)
- Flipper, Network Plugin, Fresco Plugin, and SoLoader

### 3. **Android Code** (android/app/src/main/java/com/program/MainApplication.kt)
- Added Flipper client initialization in debug builds
- Registered default plugins: Inspector, SharedPreferences, Network, Fresco

### 4. **React Native Code** (App.tsx)
- Added Flipper client initialization from JavaScript
- Memory and Network plugins are registered

### 5. **iOS Configuration** (ios/Podfile)
- Added FlipperKit pods for iOS debug builds
- Network plugin support

---

## Installation Steps

### Step 1: Install NPM Dependencies
```bash
cd e:\Study\Kuliah\S1\Skripsi\Program
npm install
```

### Step 2: Install iOS Pods (if targeting iOS)
```bash
cd ios
pod install
cd ..
```

### Step 3: Rebuild Android APK
```bash
npm run android
# or
./gradlew clean
./gradlew assembleDebug
```

---

## Running Flipper Desktop

1. **Download Flipper Desktop** from [https://fbflipper.com/](https://fbflipper.com/)

2. **Start your React Native app:**
   ```bash
   npm run android    # for Android
   npm run ios        # for iOS
   ```

3. **Open Flipper Desktop** and look for your app in the device list

4. **Confirm connection:**
   - Your app should appear in the Flipper sidebar
   - You should see "Program" or your app name listed

---

## Using Memory Profiling for Leak Detection

### 1. **Open Memory Plugin**
   - In Flipper, select your app
   - Click on the **Memory** tab in the plugins list

### 2. **Record Memory Usage**
   - Click the **Record** button to start profiling
   - Interact with your app: navigate screens, trigger features, etc.
   - Watch memory usage in real-time

### 3. **Identify Leaks**
   - Look for continuously increasing memory that doesn't decrease
   - Memory should stabilize after garbage collection
   - Use the timeline to correlate memory spikes with user actions

### 4. **Force Garbage Collection**
   - Use the **Force GC** button to trigger garbage collection
   - Memory should drop if objects are being freed properly
   - If memory doesn't drop, you likely have a memory leak

### 5. **Export and Analyze**
   - Take snapshots to compare memory states
   - Use the heap dump features to identify retained objects

---

## Using Network Debugging

While debugging memory:
1. Click the **Network** tab
2. Monitor all network requests
3. Check for unnecessary or duplicate requests that could cause memory buildup
4. Look for response caching issues

---

## Troubleshooting

### App doesn't appear in Flipper
- Ensure you're using a **debug build** (Android/iOS)
- Check that Flipper Desktop is running
- Verify network connectivity between device/emulator and Flipper

### Flipper connection drops
- Restart the app: `react-native run-android --reset-cache`
- Rebuild: `./gradlew clean && ./gradlew assembleDebug`
- Restart Flipper Desktop

### Memory plugin not showing
- Ensure `flipper-plugin-memory` is installed: `npm list flipper-plugin-memory`
- Try restarting Flipper and your app
- Check that app is in debug mode

### Android build fails
- Run: `./gradlew clean`
- Then: `./gradlew assembleDebug`
- Check JDK version is 11 or higher

### iOS build fails
- Run: `cd ios && pod deintegrate && pod install && cd ..`
- Ensure Xcode is up to date
- Try: `xcode-select --reset`

---

## Key Features for Memory Leak Detection

### Memory Plugin Features
- **Real-time memory tracking** - Watch heap size changes
- **Garbage collection triggers** - Force GC to test cleanup
- **Heap snapshots** - Capture and compare memory states
- **Object tracking** - Identify which objects are retained

### Network Plugin Features
- **Request monitoring** - Track all network calls
- **Response inspection** - View response bodies and headers
- **Request timeline** - See request timing and duration
- **Performance analysis** - Identify slow requests

---

## Memory Leak Debugging Checklist

- [ ] Connect app to Flipper
- [ ] Open Memory plugin
- [ ] Start recording
- [ ] Navigate through app screens
- [ ] Trigger your suspected memory leak scenario
- [ ] Watch memory graph for continuously increasing usage
- [ ] Force garbage collection - does memory drop?
- [ ] If memory doesn't drop, you likely have a leak
- [ ] Use heap snapshots to compare before/after
- [ ] Inspect retained objects in memory

---

## Common Memory Leak Patterns in React Native

1. **Unmounted component listeners**
   ```javascript
   // ❌ Bad - listener not removed
   componentDidMount() {
     EventEmitter.on('event', this.handler);
   }
   
   // ✓ Good - listener properly cleaned up
   componentDidMount() {
     EventEmitter.on('event', this.handler);
   }
   componentWillUnmount() {
     EventEmitter.off('event', this.handler);
   }
   ```

2. **Circular references**
   - Avoid storing parent references in child objects
   - Use weak references where possible

3. **Large image caches**
   - Monitor image memory in Network plugin
   - Implement cache clearing strategy

4. **Excessive re-renders**
   - Monitor with React DevTools in Flipper
   - Use useMemo/useCallback appropriately

5. **Uncleared timers**
   ```javascript
   // ❌ Bad - timer not cleared
   useEffect(() => {
     setInterval(() => { /* ... */ }, 1000);
   }, []);
   
   // ✓ Good - timer cleaned up
   useEffect(() => {
     const timer = setInterval(() => { /* ... */ }, 1000);
     return () => clearInterval(timer);
   }, []);
   ```

---

## Additional Resources

- [Flipper Official Docs](https://fbflipper.com/)
- [React Native Debugging Guide](https://reactnative.dev/docs/debugging)
- [Android Memory Profiling](https://developer.android.com/studio/profile/memory-profiler)
- [iOS Memory Leak Detection](https://developer.apple.com/videos/play/wwdc2018/416/)

---

## Next Steps

1. Install dependencies: `npm install`
2. Rebuild your app: `npm run android` or `npm run ios`
3. Open Flipper Desktop
4. Start profiling and investigating memory issues
