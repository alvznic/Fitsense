import { useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, LayoutChangeEvent, Platform, ScrollView } from 'react-native';

interface FieldRect {
  y: number;
  h: number;
}

export function useKeyboardAutoScroll(onFocusClearError?: () => void) {
  const scrollViewRef = useRef<ScrollView>(null);
  const cardOffsetY = useRef<number>(0);
  const inputRects = useRef<Record<string, FieldRect>>({});
  const actionBottomY = useRef<number>(0);
  const scrollViewportH = useRef<number>(Dimensions.get('window').height);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const activeScrollKeyRef = useRef<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const registerCardLayout = (e: LayoutChangeEvent) => {
    cardOffsetY.current = e.nativeEvent.layout.y;
  };

  const registerFieldLayout = (key: string) => (e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    inputRects.current[key] = { y, h: height };
  };

  const registerActionLayout = (e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    actionBottomY.current = y + height;
  };

  const scrollFieldIntoView = (scrollKey: string, kh: number) => {
    const rect = inputRects.current[scrollKey];
    if (!rect) return;

    const fieldTop = cardOffsetY.current + rect.y;
    const fieldBottom = fieldTop + rect.h;
    const actionBottom = actionBottomY.current > 0 ? cardOffsetY.current + actionBottomY.current : fieldBottom;

    const windowH = Dimensions.get('window').height;
    const visibleH =
      Platform.OS === 'ios'
        ? scrollViewportH.current
        : Math.max(240, Math.min(scrollViewportH.current, windowH - kh));

    const safeTop = 44;
    const bottomPad = 20;

    // Minimal scroll so focused field is never covered by keyboard or suggestion bar
    const minForField = Math.max(0, fieldBottom + bottomPad - visibleH);
    // Do not push focused field above the safe top margin
    const maxWithoutHidingField = Math.max(0, fieldTop - safeTop);
    // Prefer bringing the primary CTA (Sign In / Create Account) into view too when possible
    const idealForAction = Math.max(0, actionBottom + bottomPad - visibleH);

    const targetY = Math.max(minForField, Math.min(maxWithoutHidingField, idealForAction));

    scrollViewRef.current?.scrollTo({
      y: targetY,
      animated: true,
    });
  };

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      }
    );

    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (keyboardHeight <= 0) {
      const resetTimer = setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      }, 60);
      return () => clearTimeout(resetTimer);
    }

    const key = activeScrollKeyRef.current;
    if (!key) return;
    // Wait for layout pass (e.g. justifyContent switch & expanded paddingBottom) before measuring scroll target
    const timer = setTimeout(() => {
      scrollFieldIntoView(key, keyboardHeight);
    }, 110);
    return () => clearTimeout(timer);
  }, [keyboardHeight]);

  const handleFieldFocus = (fieldKey: string, scrollKey: string = fieldKey) => {
    setFocusedField(fieldKey);
    activeScrollKeyRef.current = scrollKey;
    onFocusClearError?.();
    if (keyboardHeight > 0) {
      setTimeout(() => scrollFieldIntoView(scrollKey, keyboardHeight), 80);
    }
  };

  const handleFieldBlur = () => {
    setFocusedField(null);
  };

  return {
    scrollViewRef,
    scrollViewportH,
    focusedField,
    keyboardHeight,
    registerCardLayout,
    registerFieldLayout,
    registerActionLayout,
    handleFieldFocus,
    handleFieldBlur,
  };
}
