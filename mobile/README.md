# FitSense Mobile App (React Native)

This directory will contain the React Native mobile application.

## Setup (when ready to build)

```bash
npx react-native init FitSenseMobile
```

## Structure

```
mobile/
  src/
    screens/          # App screens (HomeScreen, ExerciseScreen, etc.)
    components/       # Reusable UI components
    services/         # PoseService.ts (loads .tflite models)
    exercises/        # Mirrors backend/exercises/ logic in TypeScript
      bicep_curl.ts
      shoulder_press.ts
    navigation/       # React Navigation setup
    theme/            # Colors, fonts, spacing
  assets/
    models/           # Copy .tflite and labels.json from models/
  android/
  ios/
```

## How Models Connect

1. Train models using `backend/tools/train_model.py`
2. Copy `models/<exercise>/model.tflite` and `labels.json` to `mobile/assets/models/<exercise>/`
3. The React Native app loads these via `PoseService.ts`
