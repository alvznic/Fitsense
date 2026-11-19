import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import Svg, { Circle, G, Path, Polygon, Rect } from 'react-native-svg';

const { width: W, height: H } = Dimensions.get('window');

/**
 * Reference video timeline (24 fps, 10 s total):
 *   0.0 - 1.0  Emblem fades in, dumbbells hanging at waist level
 *   1.0 - 1.75 Rep 1: curl dumbbells all the way up
 *   1.9 - 2.95 Rep 1: lower dumbbells all the way down
 *   3.05 - 3.85 Rep 2: curl up & raise into FitSense double-bicep lock
 *   3.85 - 4.35 Dumbbells dissolve onto crisp official FitSense HD icon
 *   4.75 - 5.55 Emblem shrinks and slides left
 *   5.20 - 5.95 FITSENSE wordmark slides out from behind the emblem
 *   6.40 - 7.60 Tagline ("Train Smarter. Move Better.") fades in grey, then turns white
 *   8.90 - 9.35 Cross-fade out to Login / Sign-up screen
 */
const SPEED = 1;
const TOTAL = 9350 / SPEED;
const T = (ms: number) => ms / SPEED;

// Padded 800 x 680 viewBox centered around the exact 750 x 539 FitSense emblem
// OX = 25, OY = 70.5 keeps the shield vertically & horizontally centered inside the stage.
const VB_W = 800;
const VB_H = 680;
const OX = 25;
const OY = 70.5;

const STAGE_W = Math.min(W * 0.6, 268);
const S = STAGE_W / VB_W;
const STAGE_H = VB_H * S;

// Center-pivoting box size (large enough so rotated arms/dumbbells never clip on Android/iOS)
const PIVOT_BOX = 300;
const HALF_BOX = PIVOT_BOX / 2;

const sx = (vx: number) => vx * S;
const sy = (vy: number) => vy * S;

// Exact sculpted shoulder & elbow pivots in padded 800x680 viewBox coords (zero armor step)
const L_SH = { x: 264 + OX, y: 196 + OY };
const L_EL = { x: 132 + OX, y: 198 + OY };
const R_SH = { x: 749 - 264 + OX, y: 196 + OY };
const R_EL = { x: 749 - 132 + OX, y: 198 + OY };

// Horizontal lockup geometry ([FitSense Icon] FITSENSE)
const ART_W = 750;
const ART_H = 539;
const LOCKUP_W = W * 0.86;
const LOCKUP_LEFT = (W - LOCKUP_W) / 2;
const FINAL_ICON_W = W * 0.195;
const FINAL_ICON_H = (FINAL_ICON_W * ART_H) / ART_W;
const GAP = W * 0.028;
const WORDMARK_W = LOCKUP_W - FINAL_ICON_W - GAP;
const WORDMARK_H = (WORDMARK_W * 67) / 496;
const WORDMARK_LEFT = LOCKUP_LEFT + FINAL_ICON_W + GAP;

const SHIELD_STAGE_W = ART_W * S;
const FINAL_SCALE = FINAL_ICON_W / SHIELD_STAGE_W;
const FINAL_TX = LOCKUP_LEFT + FINAL_ICON_W / 2 - W / 2;

type Key = { t: number; v: number; e?: (x: number) => number };

function track(keys: Key[], samples = 14) {
  const input: number[] = [T(keys[0].t)];
  const output: number[] = [keys[0].v];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    const ease = b.e ?? Easing.linear;
    if (a.v === b.v) {
      input.push(T(b.t));
      output.push(b.v);
      continue;
    }
    for (let k = 1; k <= samples; k++) {
      const p = k / samples;
      input.push(T(a.t + (b.t - a.t) * p));
      output.push(a.v + (b.v - a.v) * ease(p));
    }
  }
  return { inputRange: input, outputRange: output };
}

const inOutCubic = Easing.inOut(Easing.cubic);
const inOutQuad = Easing.inOut(Easing.quad);
const outCubic = Easing.out(Easing.cubic);

function DumbbellSvg({ cx, cy, angle }: { cx: number; cy: number; angle: number }) {
  return (
    <Svg width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
      <G transform={`translate(${cx}, ${cy}) rotate(${angle})`}>
        <Rect x={-82} y={-9} width={164} height={18} rx={4} fill="#0E0E10" />
        <Rect x={-58} y={-40} width={24} height={80} rx={5} fill="#0E0E10" />
        <Rect x={34} y={-40} width={24} height={80} rx={5} fill="#0E0E10" />
        <Rect x={-76} y={-5} width={152} height={10} rx={3} fill="#D4D4D8" />
        <Rect x={-54} y={-36} width={16} height={72} rx={4} fill="#FFFFFF" />
        <Rect x={38} y={-36} width={16} height={72} rx={4} fill="#FFFFFF" />
        <Rect x={-68} y={-27} width={12} height={54} rx={3} fill="#E4E4E7" />
        <Rect x={56} y={-27} width={12} height={54} rx={3} fill="#E4E4E7" />
        <Rect x={-78} y={-19} width={9} height={38} rx={3} fill="#FFFFFF" />
        <Rect x={69} y={-19} width={9} height={38} rx={3} fill="#FFFFFF" />
      </G>
    </Svg>
  );
}

interface AnimatedSplashScreenProps {
  onFinish?: () => void;
}

export default function AnimatedSplashScreen({ onFinish }: AnimatedSplashScreenProps) {
  const [fontsLoaded] = useFonts({
    'DMSans-ExtraBold': require('../../assets/fonts/DMSans-ExtraBold.ttf'),
  });
  const clock = useRef(new Animated.Value(0)).current;

  const a = useMemo(() => {
    const deg = (r: { inputRange: number[]; outputRange: number[] }) =>
      clock.interpolate({
        inputRange: r.inputRange,
        outputRange: r.outputRange.map((d) => `${d}deg`),
        extrapolate: 'clamp',
      });
    const num = (keys: Key[]) => {
      const r = track(keys);
      return clock.interpolate({ ...r, extrapolate: 'clamp' });
    };

    // Forearm curl relative to upper arm:
    // -138deg hangs naturally at waist beside torso; +6deg peaks cleanly at Rep 1 contraction;
    // 0deg locks in the exact FitSense double-bicep silhouette
    const elbowKeys: Key[] = [
      { t: 0, v: -138 },
      { t: 950, v: -138 },
      { t: 1700, v: 6, e: inOutCubic },
      { t: 1900, v: 6 },
      { t: 2850, v: -138, e: inOutQuad },
      { t: 3000, v: -138 },
      { t: 3420, v: -36, e: inOutQuad },
      { t: 3850, v: 0, e: outCubic },
      { t: 9350, v: 0 },
    ];
    const elbowTrackL = track(elbowKeys);
    const elbowTrackR = {
      inputRange: elbowTrackL.inputRange,
      outputRange: elbowTrackL.outputRange.map((d) => -d),
    };

    // Shoulder pitch:
    // Natural bicep-curl tuck (-62deg at hang, subtle -44deg forward drive at Rep 1 peak),
    // then sweeps smoothly up to 0deg into the FitSense double-bicep lock
    const shoulderKeys: Key[] = [
      { t: 0, v: -62 },
      { t: 950, v: -62 },
      { t: 1700, v: -44, e: inOutCubic },
      { t: 1900, v: -44 },
      { t: 2850, v: -62, e: inOutQuad },
      { t: 3000, v: -62 },
      { t: 3420, v: -38, e: inOutQuad },
      { t: 3850, v: 0, e: inOutCubic },
      { t: 9350, v: 0 },
    ];
    const shoulderTrackL = track(shoulderKeys);
    const shoulderTrackR = {
      inputRange: shoulderTrackL.inputRange,
      outputRange: shoulderTrackL.outputRange.map((d) => -d),
    };

    return {
      shL: deg(shoulderTrackL),
      shR: deg(shoulderTrackR),
      elL: deg(elbowTrackL),
      elR: deg(elbowTrackR),
      intro: num([
        { t: 0, v: 0 },
        { t: 340, v: 1, e: outCubic },
        { t: 9350, v: 1 },
      ]),
      // Rock-steady 1.0 scale during all dumbbell curls (no zoom pulse when lifting),
      // only shrinking smoothly to the horizontal lockup icon size at 4.70s - 5.45s
      pulse: num([
        { t: 0, v: 0.92 },
        { t: 340, v: 1, e: outCubic },
        { t: 4700, v: 1 },
        { t: 5450, v: FINAL_SCALE, e: inOutCubic },
        { t: 9350, v: FINAL_SCALE },
      ]),
      dumbbells: num([
        { t: 0, v: 1 },
        { t: 3850, v: 1 },
        { t: 4220, v: 0, e: inOutQuad },
        { t: 9350, v: 0 },
      ]),
      rigOpacity: num([
        { t: 0, v: 1 },
        { t: 4180, v: 1 },
        { t: 4460, v: 0, e: inOutQuad },
        { t: 9350, v: 0 },
      ]),
      exactIconOpacity: num([
        { t: 0, v: 0 },
        { t: 3920, v: 0 },
        { t: 4260, v: 1, e: inOutQuad },
        { t: 9350, v: 1 },
      ]),
      iconX: num([
        { t: 0, v: 0 },
        { t: 4700, v: 0 },
        { t: 5450, v: FINAL_TX, e: inOutCubic },
        { t: 9350, v: FINAL_TX },
      ]),
      wordmarkOpacity: num([
        { t: 0, v: 0 },
        { t: 5200, v: 0 },
        { t: 5850, v: 1, e: outCubic },
        { t: 9350, v: 1 },
      ]),
      wordmarkX: num([
        { t: 0, v: -WORDMARK_W * 0.25 },
        { t: 5200, v: -WORDMARK_W * 0.25 },
        { t: 5850, v: 0, e: outCubic },
        { t: 9350, v: 0 },
      ]),
      taglineGrey: num([
        { t: 0, v: 0 },
        { t: 5550, v: 0 },
        { t: 6000, v: 1, e: outCubic },
        { t: 9350, v: 1 },
      ]),
      taglineWhite: num([
        { t: 0, v: 0 },
        { t: 5900, v: 0 },
        { t: 6450, v: 1, e: inOutQuad },
        { t: 9350, v: 1 },
      ]),
      taglineY: num([
        { t: 0, v: 10 },
        { t: 5550, v: 10 },
        { t: 6000, v: 0, e: outCubic },
        { t: 9350, v: 0 },
      ]),
      exit: num([
        { t: 0, v: 1 },
        { t: 8900, v: 1 },
        { t: 9350, v: 0, e: inOutQuad },
      ]),
    };
  }, [clock]);

  useEffect(() => {
    let done = false;
    const run = Animated.timing(clock, {
      toValue: TOTAL,
      duration: TOTAL,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    run.start(({ finished }) => {
      if (finished && !done) {
        done = true;
        onFinish?.();
      }
    });
    return () => {
      done = true;
      run.stop();
    };
  }, [clock, onFinish]);

  const taglineSize = Math.round(Math.min(W * 0.052, 22));
  const taglineTop = H / 2 + FINAL_ICON_H / 2 + 24;

  return (
    <Animated.View pointerEvents="auto" style={[styles.container, { opacity: a.exit }]}>
      {/* FITSENSE wordmark: slides cleanly out from behind the FitSense diamond icon */}
      <View
        style={{
          position: 'absolute',
          left: WORDMARK_LEFT,
          top: H / 2 - WORDMARK_H / 2,
          width: WORDMARK_W,
          height: WORDMARK_H,
          overflow: 'hidden',
        }}
      >
        <Animated.View style={{ opacity: a.wordmarkOpacity, transform: [{ translateX: a.wordmarkX }] }}>
          <Image
            source={require('../../assets/images/fitsense-wordmark-dark.png')}
            style={{ width: WORDMARK_W, height: WORDMARK_H }}
            resizeMode="contain"
          />
        </Animated.View>
      </View>

      {/* FitSense Emblem Stage */}
      <Animated.View
        style={{
          position: 'absolute',
          left: (W - STAGE_W) / 2,
          top: (H - STAGE_H) / 2,
          width: STAGE_W,
          height: STAGE_H,
          opacity: a.intro,
          transform: [{ translateX: a.iconX }, { scale: a.pulse }],
          overflow: 'visible',
        }}
      >
        {/* Phase A (0.0s - 4.2s): Animated Vector Emblem with Sculpted Muscles & Articulated Dumbbell Curls */}
        <Animated.View style={{ width: STAGE_W, height: STAGE_H, opacity: a.rigOpacity, overflow: 'visible' }}>
          {/* Base Shield + Head & Sculpted V-Taper Torso */}
          <Svg width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
            <G transform={`translate(${OX}, ${OY})`}>
              <Polygon points="100,0 650,0 749,159 475,539 275,539 1,159" fill="#900000" />
              <Polygon
                points="114,18 636,18 726,162 465,521 285,521 24,162"
                fill="none"
                stroke="#B00000"
                strokeWidth="4"
                opacity={0.45}
              />
              <Polygon
                points="329,106 374,81 419,106 419,181 426,177 436,162 465,166 485,172 496,196 492,226 498,246 374,461 249,246 255,226 251,196 262,172 282,166 311,162 321,177 328,181"
                fill="#FFFFFF"
              />
              <Circle cx={264} cy={196} r={30} fill="#FFFFFF" />
              <Circle cx={485} cy={196} r={30} fill="#FFFFFF" />
            </G>
          </Svg>

          {/* Subtle Geometric Torso Definition (Pecs & Abs), dissolves before HD icon lock */}
          <Animated.View style={{ position: 'absolute', left: 0, top: 0, opacity: a.dumbbells }}>
            <Svg width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
              <G transform={`translate(${OX}, ${OY})`}>
                <Path
                  d="M 370 224 L 340 220 L 298 210 L 284 188 M 378 224 L 408 220 L 450 210 L 464 188 M 374 234 L 374 398 M 352 262 L 374 268 L 396 262 M 356 298 L 374 304 L 392 298 M 360 334 L 374 340 L 388 334"
                  fill="none"
                  stroke="#900000"
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </G>
            </Svg>
          </Animated.View>

          {/* Left Arm Rig (centered box rotation on L_SH -> L_EL) */}
          <Animated.View
            style={{
              position: 'absolute',
              left: sx(L_SH.x) - HALF_BOX,
              top: sy(L_SH.y) - HALF_BOX,
              width: PIVOT_BOX,
              height: PIVOT_BOX,
              transform: [{ rotate: a.shL }],
              overflow: 'visible',
            }}
          >
            <Svg
              width={STAGE_W}
              height={STAGE_H}
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              style={{ position: 'absolute', left: HALF_BOX - sx(L_SH.x), top: HALF_BOX - sy(L_SH.y) }}
            >
              <G transform={`translate(${OX}, ${OY})`}>
                <Polygon
                  points="264,166 244,171 215,148 186,158 164,178 138,172 114,180 106,198 114,218 134,225 154,242 198,252 236,244 252,232 274,224 290,196 282,172"
                  fill="#FFFFFF"
                />
              </G>
            </Svg>
            <Animated.View
              style={{
                position: 'absolute',
                left: HALF_BOX - sx(L_SH.x),
                top: HALF_BOX - sy(L_SH.y),
                opacity: a.dumbbells,
              }}
            >
              <Svg width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
                <G transform={`translate(${OX}, ${OY})`}>
                  <Path
                    d="M 238 186 L 214 174 L 182 192"
                    fill="none"
                    stroke="#900000"
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </G>
              </Svg>
            </Animated.View>

            <Animated.View
              style={{
                position: 'absolute',
                left: sx(L_EL.x - L_SH.x),
                top: sy(L_EL.y - L_SH.y),
                width: PIVOT_BOX,
                height: PIVOT_BOX,
                transform: [{ rotate: a.elL }],
                overflow: 'visible',
              }}
            >
              <Svg
                width={STAGE_W}
                height={STAGE_H}
                viewBox={`0 0 ${VB_W} ${VB_H}`}
                style={{ position: 'absolute', left: HALF_BOX - sx(L_EL.x), top: HALF_BOX - sy(L_EL.y) }}
              >
                <G transform={`translate(${OX}, ${OY})`}>
                  <Polygon
                    points="106,198 108,174 118,150 152,112 196,80 236,64 285,110 246,140 230,129 226,118 194,142 168,174 152,212 134,224 114,218"
                    fill="#FFFFFF"
                  />
                </G>
              </Svg>
              <Animated.View
                style={{
                  position: 'absolute',
                  left: HALF_BOX - sx(L_EL.x),
                  top: HALF_BOX - sy(L_EL.y),
                  opacity: a.dumbbells,
                }}
              >
                <Svg width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
                  <G transform={`translate(${OX}, ${OY})`}>
                    <Path
                      d="M 146 162 L 184 126"
                      fill="none"
                      stroke="#900000"
                      strokeWidth={5}
                      strokeLinecap="round"
                    />
                  </G>
                </Svg>
              </Animated.View>
              <Animated.View
                style={{
                  position: 'absolute',
                  left: HALF_BOX - sx(L_EL.x),
                  top: HALF_BOX - sy(L_EL.y),
                  opacity: a.dumbbells,
                }}
              >
                <DumbbellSvg cx={OX + 250} cy={OY + 102} angle={40} />
              </Animated.View>
            </Animated.View>
          </Animated.View>

          {/* Right Arm Rig (centered box rotation on R_SH -> R_EL) */}
          <Animated.View
            style={{
              position: 'absolute',
              left: sx(R_SH.x) - HALF_BOX,
              top: sy(R_SH.y) - HALF_BOX,
              width: PIVOT_BOX,
              height: PIVOT_BOX,
              transform: [{ rotate: a.shR }],
              overflow: 'visible',
            }}
          >
            <Svg
              width={STAGE_W}
              height={STAGE_H}
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              style={{ position: 'absolute', left: HALF_BOX - sx(R_SH.x), top: HALF_BOX - sy(R_SH.y) }}
            >
              <G transform={`translate(${OX}, ${OY})`}>
                <Polygon
                  points="485,166 505,171 534,148 563,158 585,178 611,172 635,180 643,198 635,218 615,225 595,242 551,252 513,244 497,232 475,224 459,196 467,172"
                  fill="#FFFFFF"
                />
              </G>
            </Svg>
            <Animated.View
              style={{
                position: 'absolute',
                left: HALF_BOX - sx(R_SH.x),
                top: HALF_BOX - sy(R_SH.y),
                opacity: a.dumbbells,
              }}
            >
              <Svg width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
                <G transform={`translate(${OX}, ${OY})`}>
                  <Path
                    d="M 511 186 L 535 174 L 567 192"
                    fill="none"
                    stroke="#900000"
                    strokeWidth={5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </G>
              </Svg>
            </Animated.View>

            <Animated.View
              style={{
                position: 'absolute',
                left: sx(R_EL.x - R_SH.x),
                top: sy(R_EL.y - R_SH.y),
                width: PIVOT_BOX,
                height: PIVOT_BOX,
                transform: [{ rotate: a.elR }],
                overflow: 'visible',
              }}
            >
              <Svg
                width={STAGE_W}
                height={STAGE_H}
                viewBox={`0 0 ${VB_W} ${VB_H}`}
                style={{ position: 'absolute', left: HALF_BOX - sx(R_EL.x), top: HALF_BOX - sy(R_EL.y) }}
              >
                <G transform={`translate(${OX}, ${OY})`}>
                  <Polygon
                    points="643,198 641,174 631,150 597,112 553,80 513,64 464,110 503,140 519,129 523,118 555,142 581,174 597,212 615,224 635,218"
                    fill="#FFFFFF"
                  />
                </G>
              </Svg>
              <Animated.View
                style={{
                  position: 'absolute',
                  left: HALF_BOX - sx(R_EL.x),
                  top: HALF_BOX - sy(R_EL.y),
                  opacity: a.dumbbells,
                }}
              >
                <Svg width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
                  <G transform={`translate(${OX}, ${OY})`}>
                    <Path
                      d="M 603 162 L 565 126"
                      fill="none"
                      stroke="#900000"
                      strokeWidth={5}
                      strokeLinecap="round"
                    />
                  </G>
                </Svg>
              </Animated.View>
              <Animated.View
                style={{
                  position: 'absolute',
                  left: HALF_BOX - sx(R_EL.x),
                  top: HALF_BOX - sy(R_EL.y),
                  opacity: a.dumbbells,
                }}
              >
                <DumbbellSvg cx={OX + 499} cy={OY + 102} angle={-40} />
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </Animated.View>

        {/* Phase B (3.9s - 9.35s): Official Crisp FitSense HD Icon Lockup */}
        <Animated.Image
          source={require('../../assets/images/fitsense-icon-hd.png')}
          style={{
            position: 'absolute',
            left: sx(OX),
            top: sy(OY),
            width: sx(ART_W),
            height: sy(ART_H),
            opacity: a.exactIconOpacity,
          }}
          resizeMode="contain"
        />
      </Animated.View>

      {/* Tagline: grey first, then bright white matching the DM Sans ExtraBold landing page font */}
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: taglineTop,
          alignItems: 'center',
          transform: [{ translateY: a.taglineY }],
        }}
      >
        <Animated.Text
          style={[
            styles.tagline,
            fontsLoaded ? { fontFamily: 'DMSans-ExtraBold' } : { fontWeight: '800' },
            { fontSize: taglineSize, color: '#A1A1AA', opacity: a.taglineGrey },
          ]}
        >
          Train Smarter. Move Better.
        </Animated.Text>
        <Animated.Text
          style={[
            styles.tagline,
            fontsLoaded ? { fontFamily: 'DMSans-ExtraBold' } : { fontWeight: '800' },
            { fontSize: taglineSize, color: '#FFFFFF', opacity: a.taglineWhite, position: 'absolute' },
          ]}
        >
          {'Train '}
          <Text style={{ color: '#EF4444' }}>Smarter.</Text>
          {' Move '}
          <Text style={{ color: '#EF4444' }}>Better.</Text>
        </Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0E0E10',
    zIndex: 9999,
    elevation: 9999,
  },
  tagline: {
    letterSpacing: -0.6,
    textAlign: 'center',
  },
});
