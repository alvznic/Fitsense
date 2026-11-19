import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Keyboard,
  TouchableWithoutFeedback,
  ImageBackground,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { api } from '../../services/api';
import { persistAuthenticatedSession } from '../../services/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { LinearGradient } from 'expo-linear-gradient';
import { LegalModal, LegalTab } from '../../components/ui/LegalModal';

export default function RegisterScreen() {
  const router = useRouter();

  // Form Field States
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Legal Modal State
  const [legalModalVisible, setLegalModalVisible] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab>('terms');

  const openLegalModal = (tab: LegalTab) => {
    console.log('[Register] Opening legal modal tab:', tab);
    Haptics.selectionAsync().catch(() => {});
    setLegalModalTab(tab);
    setLegalModalVisible(true);
  };

  // Keyboard & Field Auto-Scroll State
  const scrollViewRef = useRef<ScrollView>(null);
  const cardOffsetY = useRef<number>(0);
  const inputOffsets = useRef<Record<string, number>>({});
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const focusedFieldRef = useRef<string | null>(null);
  focusedFieldRef.current = focusedField;
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        const kh = e.endCoordinates.height;
        setKeyboardHeight(kh);
        const current = focusedFieldRef.current;
        if (current && typeof inputOffsets.current[current] === 'number') {
          setTimeout(() => {
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, inputOffsets.current[current] - 30),
              animated: true,
            });
          }, 60);
        }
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

  const handleFieldFocus = (fieldKey: string) => {
    setFocusedField(fieldKey);
    setErrorMessage(null);
    const targetY = inputOffsets.current[fieldKey];
    if (typeof targetY === 'number') {
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({
          y: Math.max(0, targetY - 30),
          animated: true,
        });
      }, 60);
    }
  };

  // Real-time Email Validity
  const isEmailValid = useMemo(() => {
    if (!email.trim()) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  }, [email]);

  // Real-time Password Strength Evaluation
  const passwordAnalysis = useMemo(() => {
    const pwd = password;
    const minLength = pwd.length >= 8;
    const hasUpper = /[A-Z]/.test(pwd);
    const hasLower = /[a-z]/.test(pwd);
    const hasNumber = /[0-9]/.test(pwd);
    const hasSpecial = /[^A-Za-z0-9]/.test(pwd);

    let score = 0;
    if (minLength) score += 1;
    if (hasUpper && hasLower) score += 1;
    if (hasNumber) score += 1;
    if (hasSpecial) score += 1;

    let label = '';
    let color = '#3F3F46'; // default zinc
    if (pwd.length === 0) {
      label = '';
      color = '#3F3F46';
    } else if (score <= 1) {
      label = 'Weak';
      color = '#EF4444'; // Red
    } else if (score === 2 || score === 3) {
      label = 'Medium';
      color = '#F59E0B'; // Amber
    } else {
      label = 'Strong';
      color = '#10B981'; // Emerald
    }

    return {
      minLength,
      hasUpper,
      hasLower,
      hasNumber,
      hasSpecial,
      score,
      label,
      color,
      isAcceptable: minLength && score >= 2,
    };
  }, [password]);

  // Real-time Confirm Password Matching
  const passwordsMatch = useMemo(() => {
    if (!confirmPassword) return null;
    return password === confirmPassword;
  }, [password, confirmPassword]);

  const handleToggleAgreed = () => {
    Haptics.selectionAsync().catch(() => {});
    setAgreed((prev) => !prev);
    setErrorMessage(null);
  };

  const handleRegister = async () => {
    setErrorMessage(null);

    // 1. Name Validation
    if (!firstName.trim() || !lastName.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMessage('Please enter both your first and last name.');
      handleFieldFocus('name');
      return;
    }

    // 2. Email Validation
    if (!email.trim() || isEmailValid === false) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMessage('Please enter a valid email address (e.g. name@example.com).');
      handleFieldFocus('email');
      return;
    }

    // 3. Password Strength Validation
    if (!password || password.length < 8) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMessage('Password must be at least 8 characters long.');
      handleFieldFocus('password');
      return;
    }

    if (!passwordAnalysis.isAcceptable) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMessage('Please create a stronger password with a mix of numbers, letters, and symbols.');
      handleFieldFocus('password');
      return;
    }

    // 4. Confirm Password Match
    if (password !== confirmPassword) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMessage('Passwords do not match. Please verify your confirmation password.');
      handleFieldFocus('confirmPassword');
      return;
    }

    // 5. Terms Agreement
    if (!agreed) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMessage('Please accept the Terms of Service & Privacy Policy to create your account.');
      return;
    }

    try {
      setIsLoading(true);
      Keyboard.dismiss();

      const response = await api.post('/auth/register', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await persistAuthenticatedSession(response.data);

      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Registration error:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      const rawMessage = error.response?.data?.message || 'Registration failed. Please try again.';
      const cleanMessage = Array.isArray(rawMessage) ? rawMessage.join('\n') : rawMessage;
      setErrorMessage(cleanMessage);
      Alert.alert('Registration Failed', cleanMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);
      Keyboard.dismiss();
      await GoogleSignin.hasPlayServices();

      const isSignedIn = GoogleSignin.hasPreviousSignIn();
      if (isSignedIn) {
        try {
          await GoogleSignin.signOut();
        } catch {}
      }

      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo.data?.idToken || (userInfo as any)?.idToken;

      if (!idToken) {
        throw new Error('No Google ID token received.');
      }

      const response = await api.post('/auth/google', { idToken, intent: 'signup' });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await persistAuthenticatedSession(response.data);

      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Google Sign Up error:', error);
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Error', 'Google Play Services not available or outdated.');
      } else if (String(error?.message || '').includes('DEVELOPER_ERROR') || error?.code === '10') {
        Alert.alert(
          'Google Configuration Error',
          'Google Sign-In is misconfigured (DEVELOPER_ERROR). Please ensure the debug SHA-1 fingerprint and package name (com.dreifinity0x.fitsense) are registered in Google Cloud Console.'
        );
      } else if (error.code !== statusCodes.SIGN_IN_CANCELLED && error.code !== statusCodes.IN_PROGRESS) {
        const errorMessage = error.response?.data?.message || error.message || 'An unexpected error occurred';
        setErrorMessage(errorMessage);
        Alert.alert('Google Sign Up Failed', errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-black"
    >
      {/* Background Graphic with Gradient */}
      <ImageBackground
        source={{
          uri: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1000&auto=format&fit=crop',
        }}
        className="absolute w-full h-full"
        resizeMode="cover"
      >
        <LinearGradient
          colors={['rgba(0,0,0,0.5)', 'rgba(10,10,10,0.85)', 'rgba(10,10,10,0.98)', '#0A0A0A']}
          locations={[0, 0.3, 0.65, 1]}
          className="absolute w-full h-full"
        />
      </ImageBackground>

      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: keyboardHeight > 0 ? keyboardHeight + 80 : 40,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          className="px-6 pt-14"
        >
          {/* Top Bar with Back Navigation */}
          <View className="flex-row items-center justify-between mb-6">
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              className="w-10 h-10 rounded-full bg-white/10 items-center justify-center border border-white/10"
            >
              <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
            </TouchableOpacity>

            <Text className="text-xl font-black text-[#CC0000] tracking-tighter italic">
              FITSENSE
            </Text>

            <View className="w-10" />
          </View>

          {/* Heading */}
          <View className="mb-6">
            <Text className="text-3xl font-black text-white tracking-tight">
              Create Your Account
            </Text>
            <Text className="text-zinc-400 text-sm mt-1.5 font-medium">
              Join the elite network for personalized AI motion tracking.
            </Text>
          </View>

          {/* Inline Error Alert Banner */}
          {errorMessage && (
            <View className="bg-rose-950/80 border border-rose-500/50 rounded-2xl p-4 mb-4 flex-row items-center">
              <Ionicons name="alert-circle" size={22} color="#F43F5E" style={{ marginRight: 10 }} />
              <Text className="text-rose-200 text-xs font-semibold flex-1 leading-5">
                {errorMessage}
              </Text>
            </View>
          )}

          {/* Glassmorphic Form Card */}
          <View
            onLayout={(e) => {
              cardOffsetY.current = e.nativeEvent.layout.y;
            }}
            className="bg-zinc-900/85 p-5 sm:p-6 rounded-3xl border border-white/10 shadow-2xl mb-6 backdrop-blur-md"
          >
            {/* First Name & Last Name (Side-by-Side) */}
            <View
              onLayout={(e) => {
                inputOffsets.current['name'] = cardOffsetY.current + e.nativeEvent.layout.y;
              }}
              className="flex-row justify-between mb-4 gap-3"
            >
              {/* First Name */}
              <View className="flex-1">
                <Text className="text-zinc-300 font-semibold text-xs mb-1.5 ml-1">
                  First Name
                </Text>
                <View
                  className={`flex-row items-center px-3.5 py-3.5 rounded-2xl bg-black/60 border ${
                    focusedField === 'firstName'
                      ? 'border-[#CC0000] bg-black/80'
                      : firstName.trim().length >= 2
                      ? 'border-emerald-500/50'
                      : 'border-white/10'
                  }`}
                >
                  <Ionicons
                    name="person-outline"
                    size={17}
                    color={
                      focusedField === 'firstName'
                        ? '#CC0000'
                        : firstName.trim().length >= 2
                        ? '#10B981'
                        : '#9CA3AF'
                    }
                    style={{ marginRight: 8 }}
                  />
                  <TextInput
                    placeholder="Carl"
                    placeholderTextColor="#6B7280"
                    value={firstName}
                    onChangeText={setFirstName}
                    onFocus={() => handleFieldFocus('name')}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="words"
                    className="flex-1 text-white text-base font-medium py-0"
                  />
                </View>
              </View>

              {/* Last Name */}
              <View className="flex-1">
                <Text className="text-zinc-300 font-semibold text-xs mb-1.5 ml-1">
                  Last Name
                </Text>
                <View
                  className={`flex-row items-center px-3.5 py-3.5 rounded-2xl bg-black/60 border ${
                    focusedField === 'lastName'
                      ? 'border-[#CC0000] bg-black/80'
                      : lastName.trim().length >= 2
                      ? 'border-emerald-500/50'
                      : 'border-white/10'
                  }`}
                >
                  <Ionicons
                    name="person-outline"
                    size={17}
                    color={
                      focusedField === 'lastName'
                        ? '#CC0000'
                        : lastName.trim().length >= 2
                        ? '#10B981'
                        : '#9CA3AF'
                    }
                    style={{ marginRight: 8 }}
                  />
                  <TextInput
                    placeholder="Sampan"
                    placeholderTextColor="#6B7280"
                    value={lastName}
                    onChangeText={setLastName}
                    onFocus={() => handleFieldFocus('name')}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="words"
                    className="flex-1 text-white text-base font-medium py-0"
                  />
                </View>
              </View>
            </View>

            {/* Email Address */}
            <View
              onLayout={(e) => {
                inputOffsets.current['email'] = cardOffsetY.current + e.nativeEvent.layout.y;
              }}
              className="mb-4"
            >
              <View className="flex-row items-center justify-between mb-1.5 ml-1">
                <Text className="text-zinc-300 font-semibold text-xs">Email Address</Text>
                {isEmailValid === true && (
                  <Text className="text-emerald-400 text-[11px] font-semibold flex-row items-center">
                    Valid email
                  </Text>
                )}
                {isEmailValid === false && email.length > 3 && (
                  <Text className="text-rose-400 text-[11px] font-semibold">
                    Invalid format
                  </Text>
                )}
              </View>

              <View
                className={`flex-row items-center px-4 py-3.5 rounded-2xl bg-black/60 border ${
                  focusedField === 'email'
                    ? 'border-[#CC0000] bg-black/80'
                    : isEmailValid === true
                    ? 'border-emerald-500/50'
                    : isEmailValid === false && email.length > 3
                    ? 'border-rose-500/50'
                    : 'border-white/10'
                }`}
              >
                <Ionicons
                  name="mail-outline"
                  size={19}
                  color={
                    focusedField === 'email'
                      ? '#CC0000'
                      : isEmailValid === true
                      ? '#10B981'
                      : '#9CA3AF'
                  }
                  style={{ marginRight: 10 }}
                />
                <TextInput
                  placeholder="your@email.com"
                  placeholderTextColor="#6B7280"
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => handleFieldFocus('email')}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  className="flex-1 text-white text-base font-medium py-0"
                />
                {isEmailValid === true && (
                  <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                )}
              </View>
            </View>

            {/* Set Password Field */}
            <View
              onLayout={(e) => {
                inputOffsets.current['password'] = cardOffsetY.current + e.nativeEvent.layout.y;
              }}
              className="mb-3"
            >
              <View className="flex-row items-center justify-between mb-1.5 ml-1">
                <Text className="text-zinc-300 font-semibold text-xs">Set Password</Text>
                {password.length > 0 && (
                  <View className="flex-row items-center gap-1.5">
                    <Text
                      style={{ color: passwordAnalysis.color }}
                      className="text-[11px] font-bold uppercase tracking-wider"
                    >
                      {passwordAnalysis.label}
                    </Text>
                  </View>
                )}
              </View>

              <View
                className={`flex-row items-center px-4 py-3.5 rounded-2xl bg-black/60 border ${
                  focusedField === 'password' ? 'border-[#CC0000] bg-black/80' : 'border-white/10'
                }`}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={19}
                  color={focusedField === 'password' ? '#CC0000' : '#9CA3AF'}
                  style={{ marginRight: 10 }}
                />
                <TextInput
                  className="flex-1 text-white text-base font-medium py-0"
                  placeholder="At least 8 characters"
                  placeholderTextColor="#6B7280"
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => handleFieldFocus('password')}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  className="p-1"
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              </View>

              {/* Dynamic Password Strength Progress Bar */}
              {password.length > 0 && (
                <View className="mt-2.5">
                  <View className="flex-row gap-1.5 h-1.5 w-full">
                    {[1, 2, 3, 4].map((seg) => (
                      <View
                        key={seg}
                        style={{
                          backgroundColor:
                            passwordAnalysis.score >= seg
                              ? passwordAnalysis.color
                              : '#27272A',
                        }}
                        className="flex-1 rounded-full"
                      />
                    ))}
                  </View>

                  {/* Real-Time Password Criteria Checklist */}
                  <View className="mt-3 bg-black/40 p-3 rounded-xl border border-white/5 space-y-1.5">
                    <Text className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase mb-1">
                      Password Requirements:
                    </Text>

                    {/* Criteria 1: 8+ Characters */}
                    <View className="flex-row items-center gap-2">
                      <Ionicons
                        name={
                          passwordAnalysis.minLength
                            ? 'checkmark-circle'
                            : 'ellipse-outline'
                        }
                        size={13}
                        color={passwordAnalysis.minLength ? '#10B981' : '#6B7280'}
                      />
                      <Text
                        className={`text-[11px] font-medium ${
                          passwordAnalysis.minLength ? 'text-emerald-400' : 'text-zinc-400'
                        }`}
                      >
                        At least 8 characters long
                      </Text>
                    </View>

                    {/* Criteria 2: Mixed Case (Upper + Lower) */}
                    <View className="flex-row items-center gap-2">
                      <Ionicons
                        name={
                          passwordAnalysis.hasUpper && passwordAnalysis.hasLower
                            ? 'checkmark-circle'
                            : 'ellipse-outline'
                        }
                        size={13}
                        color={
                          passwordAnalysis.hasUpper && passwordAnalysis.hasLower
                            ? '#10B981'
                            : '#6B7280'
                        }
                      />
                      <Text
                        className={`text-[11px] font-medium ${
                          passwordAnalysis.hasUpper && passwordAnalysis.hasLower
                            ? 'text-emerald-400'
                            : 'text-zinc-400'
                        }`}
                      >
                        Contains uppercase & lowercase letters
                      </Text>
                    </View>

                    {/* Criteria 3: Numbers */}
                    <View className="flex-row items-center gap-2">
                      <Ionicons
                        name={
                          passwordAnalysis.hasNumber
                            ? 'checkmark-circle'
                            : 'ellipse-outline'
                        }
                        size={13}
                        color={passwordAnalysis.hasNumber ? '#10B981' : '#6B7280'}
                      />
                      <Text
                        className={`text-[11px] font-medium ${
                          passwordAnalysis.hasNumber ? 'text-emerald-400' : 'text-zinc-400'
                        }`}
                      >
                        Contains at least one number (0-9)
                      </Text>
                    </View>

                    {/* Criteria 4: Special Symbols */}
                    <View className="flex-row items-center gap-2">
                      <Ionicons
                        name={
                          passwordAnalysis.hasSpecial
                            ? 'checkmark-circle'
                            : 'ellipse-outline'
                        }
                        size={13}
                        color={passwordAnalysis.hasSpecial ? '#10B981' : '#6B7280'}
                      />
                      <Text
                        className={`text-[11px] font-medium ${
                          passwordAnalysis.hasSpecial ? 'text-emerald-400' : 'text-zinc-400'
                        }`}
                      >
                        Contains special characters (!@#$%...)
                      </Text>
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* Confirm Password Field */}
            <View
              onLayout={(e) => {
                inputOffsets.current['confirmPassword'] = cardOffsetY.current + e.nativeEvent.layout.y;
              }}
              className="mb-5 mt-2"
            >
              <View className="flex-row items-center justify-between mb-1.5 ml-1">
                <Text className="text-zinc-300 font-semibold text-xs">Confirm Password</Text>
                {passwordsMatch === true && confirmPassword.length >= 6 && (
                  <Text className="text-emerald-400 text-[11px] font-semibold">
                    Passwords match
                  </Text>
                )}
                {passwordsMatch === false && confirmPassword.length > 0 && (
                  <Text className="text-rose-400 text-[11px] font-semibold">
                    Passwords do not match
                  </Text>
                )}
              </View>

              <View
                className={`flex-row items-center px-4 py-3.5 rounded-2xl bg-black/60 border ${
                  focusedField === 'confirmPassword'
                    ? 'border-[#CC0000] bg-black/80'
                    : passwordsMatch === true && confirmPassword.length >= 6
                    ? 'border-emerald-500/60'
                    : passwordsMatch === false && confirmPassword.length > 0
                    ? 'border-rose-500/60'
                    : 'border-white/10'
                }`}
              >
                <Ionicons
                  name="shield-checkmark-outline"
                  size={19}
                  color={
                    focusedField === 'confirmPassword'
                      ? '#CC0000'
                      : passwordsMatch === true
                      ? '#10B981'
                      : '#9CA3AF'
                  }
                  style={{ marginRight: 10 }}
                />
                <TextInput
                  className="flex-1 text-white text-base font-medium py-0"
                  placeholder="Repeat your password"
                  placeholderTextColor="#6B7280"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  onFocus={() => handleFieldFocus('confirmPassword')}
                  onBlur={() => setFocusedField(null)}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  className="p-1"
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color="#9CA3AF"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Terms and Conditions Checkbox & Legal Links */}
            <View className="flex-row items-start mb-6 px-1">
              <TouchableOpacity
                onPress={handleToggleAgreed}
                activeOpacity={0.8}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: agreed }}
                accessibilityLabel="Agree to Terms of Service and Privacy Policy"
                className={`w-5 h-5 border rounded-md mt-0.5 mr-3 items-center justify-center ${
                  agreed ? 'bg-[#CC0000] border-[#CC0000]' : 'border-zinc-500 bg-black/40'
                }`}
              >
                {agreed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </TouchableOpacity>

              <View className="flex-1">
                <Text className="text-zinc-400 text-xs leading-5">
                  By creating an account, you agree to our
                </Text>
                <View className="flex-row items-center flex-wrap mt-0.5">
                  <TouchableOpacity
                    onPress={() => openLegalModal('terms')}
                    activeOpacity={0.7}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                    accessibilityRole="link"
                    accessibilityLabel="Open Terms of Service"
                  >
                    <Text className="text-[#EF4444] text-xs font-bold underline">
                      Terms of Service
                    </Text>
                  </TouchableOpacity>
                  <Text className="text-zinc-400 text-xs leading-5 mx-1">and</Text>
                  <TouchableOpacity
                    onPress={() => openLegalModal('privacy')}
                    activeOpacity={0.7}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                    accessibilityRole="link"
                    accessibilityLabel="Open Privacy Policy"
                  >
                    <Text className="text-[#EF4444] text-xs font-bold underline">
                      Privacy Policy
                    </Text>
                  </TouchableOpacity>
                  <Text className="text-zinc-400 text-xs leading-5">.</Text>
                </View>
              </View>
            </View>

            {/* Primary Create Account Button */}
            <TouchableOpacity
              onPress={handleRegister}
              disabled={isLoading}
              activeOpacity={0.85}
              className="bg-[#CC0000] rounded-2xl flex-row items-center justify-center py-4 shadow-lg shadow-red-950/60"
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-white font-extrabold text-[15px] tracking-wider uppercase">
                  Create Account
                </Text>
              )}
            </TouchableOpacity>

            {/* Link to Login */}
            <View className="flex-row justify-center items-center mt-5">
              <Text className="text-zinc-400 text-xs font-medium mr-1.5">
                Already have an account?
              </Text>
              <TouchableOpacity
                onPress={() => router.replace('/(auth)/login')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text className="text-[#EF4444] text-xs font-bold underline">
                  Sign In
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Divider */}
          <View className="flex-row items-center mb-5 px-2">
            <View className="flex-1 h-[1px] bg-zinc-800" />
            <Text className="text-zinc-500 text-[10px] font-bold tracking-widest px-4 uppercase">
              Or Sign Up With
            </Text>
            <View className="flex-1 h-[1px] bg-zinc-800" />
          </View>

          {/* Social Sign Up Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            activeOpacity={0.85}
            className="bg-white rounded-2xl flex-row items-center justify-center py-3.5 w-full shadow-lg border border-zinc-200"
          >
            <Ionicons name="logo-google" size={19} color="#000000" />
            <Text className="text-black font-extrabold text-[14px] ml-2 tracking-wide">
              Continue with Google
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </TouchableWithoutFeedback>

      {/* Terms of Service & Privacy Policy Modal */}
      <LegalModal
        visible={legalModalVisible}
        initialTab={legalModalTab}
        onClose={() => setLegalModalVisible(false)}
        onAccept={() => {
          setAgreed(true);
          setErrorMessage(null);
        }}
        showAcceptButton={true}
      />
    </KeyboardAvoidingView>
  );
}
