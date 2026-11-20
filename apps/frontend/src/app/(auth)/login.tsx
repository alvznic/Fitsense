import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ImageBackground,
  Image,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
  TouchableWithoutFeedback,
} from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../../services/api';
import { persistAuthenticatedSession } from '../../services/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LegalModal, LegalTab } from '../../components/ui/LegalModal';
import { useKeyboardAutoScroll } from '../../hooks/useKeyboardAutoScroll';

export default function LoginScreen() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Legal Modal State
  const [legalModalVisible, setLegalModalVisible] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab>('terms');

  const openLegalModal = (tab: LegalTab) => {
    console.log('[Login] Opening legal modal tab:', tab);
    Haptics.selectionAsync().catch(() => {});
    setLegalModalTab(tab);
    setLegalModalVisible(true);
  };

  const {
    scrollViewRef,
    scrollViewportH,
    focusedField,
    keyboardHeight,
    registerCardLayout,
    registerFieldLayout,
    registerActionLayout,
    handleFieldFocus,
    handleFieldBlur,
  } = useKeyboardAutoScroll(() => setErrorMessage(null));

  const handleLogin = async () => {
    setErrorMessage(null);

    if (!email.trim() || !password) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    try {
      setIsLoading(true);
      Keyboard.dismiss();

      const response = await api.post('/auth/login', {
        email: email.trim().toLowerCase(),
        password: password.trim(),
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await persistAuthenticatedSession(response.data);

      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Local Auth error:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      const rawMessage =
        error.response?.data?.message || 'Authentication failed. Please verify your credentials and try again.';
      const cleanMessage = Array.isArray(rawMessage) ? rawMessage.join('\n') : rawMessage;
      setErrorMessage(cleanMessage);
      Alert.alert('Login Failed', cleanMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true);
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

      if (!idToken) throw new Error('No Google ID token received.');

      const response = await api.post('/auth/google', { idToken, intent: 'login' });

      await persistAuthenticatedSession(response.data);

      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Google Login error:', error);
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Error', 'Google Play Services not available or outdated.');
      } else if (String(error?.message || '').includes('DEVELOPER_ERROR') || error?.code === '10') {
        Alert.alert(
          'Google Configuration Error',
          'Google Sign-In is misconfigured (DEVELOPER_ERROR). Please ensure the debug SHA-1 fingerprint and package name (com.dreifinity0x.fitsense) are registered in Google Cloud Console.'
        );
      } else if (error.code !== statusCodes.SIGN_IN_CANCELLED && error.code !== statusCodes.IN_PROGRESS) {
        const errorMessage = error.response?.data?.message || error.message || 'An unexpected error occurred';
        Alert.alert('Google Login Failed', errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#0A0A0A' }}>
      {/* Fixed Athletic Background Image (never shifts or flashes white during keyboard resize) */}
      <ImageBackground
        source={{
          uri: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=1000&auto=format&fit=crop',
        }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#0A0A0A' }}
        resizeMode="cover"
      >
        <LinearGradient
          colors={['rgba(0,0,0,0.38)', 'rgba(10,10,10,0.52)', 'rgba(10,10,10,0.68)', 'rgba(10,10,10,0.82)']}
          locations={[0, 0.35, 0.72, 1]}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
      </ImageBackground>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: 'transparent' }}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            ref={scrollViewRef}
            onLayout={(e) => {
              scrollViewportH.current = e.nativeEvent.layout.height;
            }}
            style={{ flex: 1, backgroundColor: 'transparent' }}
            overScrollMode="never"
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: keyboardHeight > 0 ? 'flex-start' : 'center',
              paddingTop: keyboardHeight > 0 ? 48 : 36,
              paddingBottom: keyboardHeight > 0 ? keyboardHeight + 48 : 36,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            className="flex-1 px-6"
          >
          {/* Top Branding Header */}
          <View className="items-center mb-6">
            <View className="bg-white/95 px-5 py-2.5 rounded-full shadow-xl border border-white/20 flex-row items-center">
              <Image
                source={require('../../../assets/images/logo-fitsense.png')}
                className="w-36 h-9"
                resizeMode="contain"
              />
            </View>
          </View>

          {/* Hero Typography */}
          <View className="mb-6 items-center">
            <Text className="font-black text-white tracking-tighter text-[36px] leading-[40px] text-center">
              Train <Text style={{ color: '#EF4444' }}>Smarter.</Text>
            </Text>
            <Text className="font-black text-white tracking-tighter text-[36px] leading-[40px] text-center">
              Move <Text style={{ color: '#EF4444' }}>Better.</Text>
            </Text>
            <Text
              className="text-sm mt-2 font-medium text-center px-2"
              style={{
                color: '#F4F4F5',
                textShadowColor: 'rgba(0,0,0,0.9)',
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 6,
              }}
            >
              Sign in to continue your personalized AI workout training.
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
            onLayout={registerCardLayout}
            className="bg-zinc-900/85 p-5 sm:p-6 rounded-3xl border border-white/10 shadow-2xl mb-6 backdrop-blur-md"
          >
            {/* Email Field */}
            <View
              onLayout={registerFieldLayout('email')}
              className="mb-4"
            >
              <Text className="text-zinc-300 font-semibold text-xs mb-1.5 ml-1">
                Email Address
              </Text>
              <View
                className={`flex-row items-center px-4 py-3.5 rounded-2xl bg-black/60 border ${
                  focusedField === 'email' ? 'border-[#CC0000] bg-black/80' : 'border-white/10'
                }`}
              >
                <Ionicons
                  name="mail-outline"
                  size={19}
                  color={focusedField === 'email' ? '#CC0000' : '#9CA3AF'}
                  style={{ marginRight: 10 }}
                />
                <TextInput
                  placeholder="name@example.com"
                  placeholderTextColor="#6B7280"
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => handleFieldFocus('email')}
                  onBlur={handleFieldBlur}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  className="flex-1 text-white text-base font-medium py-0"
                />
              </View>
            </View>

            {/* Password Field */}
            <View
              onLayout={registerFieldLayout('password')}
              className="mb-5"
            >
              <View className="flex-row items-center justify-between mb-1.5 ml-1">
                <Text className="text-zinc-300 font-semibold text-xs">Password</Text>
                <TouchableOpacity
                  onPress={() =>
                    Alert.alert(
                      'Reset Password',
                      'Please contact your administrator or check your registered email for password recovery instructions.'
                    )
                  }
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text className="text-zinc-400 text-xs font-semibold">Forgot Password?</Text>
                </TouchableOpacity>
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
                  placeholder="Enter your password"
                  placeholderTextColor="#6B7280"
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => handleFieldFocus('password')}
                  onBlur={handleFieldBlur}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  className="flex-1 text-white text-base font-medium py-0"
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
            </View>

            {/* Primary Sign In Button */}
            <TouchableOpacity
              onLayout={registerActionLayout}
              onPress={handleLogin}
              disabled={isLoading}
              activeOpacity={0.85}
              className="bg-[#CC0000] rounded-2xl flex-row items-center justify-center py-4 shadow-lg shadow-red-950/60"
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-white font-extrabold text-[15px] tracking-wider uppercase">
                  Sign In
                </Text>
              )}
            </TouchableOpacity>

            {/* Switch to Register Screen */}
            <View className="flex-row justify-center items-center mt-5">
              <Text className="text-zinc-400 text-xs font-medium mr-1.5">
                Don't have an account?
              </Text>
              <TouchableOpacity
                onPress={() => router.push('/(auth)/register')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text className="text-[#EF4444] text-xs font-bold underline">
                  Create Account
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Divider */}
          <View className="flex-row items-center mb-5 px-2">
            <View className="flex-1 h-[1px] bg-zinc-700" />
            <Text className="text-zinc-300 text-[10px] font-bold tracking-widest px-4 uppercase">
              Or Continue With
            </Text>
            <View className="flex-1 h-[1px] bg-zinc-700" />
          </View>

          {/* Google Sign In Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            activeOpacity={0.85}
            className="bg-white rounded-2xl flex-row items-center justify-center py-3 w-full shadow-lg border border-zinc-200"
          >
            <Ionicons name="logo-google" size={18} color="#000000" />
            <Text className="text-black font-extrabold text-[14px] ml-2 tracking-wide">
              Continue with Google
            </Text>
          </TouchableOpacity>

          {/* Legal Terms & Privacy Notice */}
          <View className="flex-row items-center justify-center flex-wrap mt-6 mb-2 px-4">
            <Text className="text-zinc-300 text-[11px] text-center">
              By continuing, you agree to FitSense's{' '}
            </Text>
            <TouchableOpacity
              onPress={() => openLegalModal('terms')}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              accessibilityRole="link"
              accessibilityLabel="Open Terms of Service"
            >
              <Text className="text-white text-[11px] font-semibold underline">
                Terms of Service
              </Text>
            </TouchableOpacity>
            <Text className="text-zinc-300 text-[11px]"> and </Text>
            <TouchableOpacity
              onPress={() => openLegalModal('privacy')}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              accessibilityRole="link"
              accessibilityLabel="Open Privacy Policy"
            >
              <Text className="text-white text-[11px] font-semibold underline">
                Privacy Policy
              </Text>
            </TouchableOpacity>
            <Text className="text-zinc-300 text-[11px]">.</Text>
          </View>
        </ScrollView>
      </TouchableWithoutFeedback>
      </KeyboardAvoidingView>

      {/* Terms of Service & Privacy Policy Modal */}
      <LegalModal
        visible={legalModalVisible}
        initialTab={legalModalTab}
        onClose={() => setLegalModalVisible(false)}
        showAcceptButton={false}
      />
    </View>
  );
}
