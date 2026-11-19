import React, { useState, useRef, useEffect } from 'react';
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
import { api } from '../../services/api';
import { persistAuthenticatedSession } from '../../services/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { LinearGradient } from 'expo-linear-gradient';

export default function RegisterScreen() {
  const router = useRouter();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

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

  const handleRegister = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      Alert.alert('Missing Information', 'Please fill in all fields to create your account.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Password Too Short', 'Password must be at least 6 characters long.');
      return;
    }

    if (!agreed) {
      Alert.alert('Terms & Conditions', 'You must agree to the Terms of Service and Privacy Policy to continue.');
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

      await persistAuthenticatedSession(response.data);

      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Registration error:', error);
      const message = error.response?.data?.message || 'Registration failed. Please try again.';
      Alert.alert('Registration Failed', Array.isArray(message) ? message[0] : message);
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

      if (!idToken) {
        throw new Error('No Google ID token received.');
      }

      const response = await api.post('/auth/google', { idToken, intent: 'signup' });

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
          <View className="flex-row items-center justify-between mb-4">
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

          {/* Step Progress Pill */}
          <View className="mb-6">
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-[11px] font-bold tracking-widest text-[#CC0000] uppercase">
                Step 1 of 3 • Account Creation
              </Text>
              <Text className="text-[11px] font-semibold text-zinc-400">
                33%
              </Text>
            </View>
            <View className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
              <View className="h-full w-1/3 bg-[#CC0000] rounded-full" />
            </View>
          </View>

          {/* Heading */}
          <View className="mb-6">
            <Text className="text-3xl font-black text-white tracking-tight">
              Create Your Account
            </Text>
            <Text className="text-zinc-400 text-sm mt-1 font-medium">
              Join the elite network for personalized AI motion tracking.
            </Text>
          </View>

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
              <View className="flex-1">
                <Text className="text-zinc-300 font-semibold text-xs mb-1.5 ml-1">
                  First Name
                </Text>
                <View
                  className={`flex-row items-center px-3.5 py-3.5 rounded-2xl bg-black/60 border ${
                    focusedField === 'firstName' ? 'border-[#CC0000] bg-black/80' : 'border-white/10'
                  }`}
                >
                  <Ionicons
                    name="person-outline"
                    size={17}
                    color={focusedField === 'firstName' ? '#CC0000' : '#9CA3AF'}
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

              <View className="flex-1">
                <Text className="text-zinc-300 font-semibold text-xs mb-1.5 ml-1">
                  Last Name
                </Text>
                <View
                  className={`flex-row items-center px-3.5 py-3.5 rounded-2xl bg-black/60 border ${
                    focusedField === 'lastName' ? 'border-[#CC0000] bg-black/80' : 'border-white/10'
                  }`}
                >
                  <Ionicons
                    name="person-outline"
                    size={17}
                    color={focusedField === 'lastName' ? '#CC0000' : '#9CA3AF'}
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
              </View>
            </View>

            {/* Set Password */}
            <View
              onLayout={(e) => {
                inputOffsets.current['password'] = cardOffsetY.current + e.nativeEvent.layout.y;
              }}
              className="mb-5"
            >
              <Text className="text-zinc-300 font-semibold text-xs mb-1.5 ml-1">
                Set Password
              </Text>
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
                  placeholder="Minimum of 6 characters"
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
            </View>

            {/* Terms and Conditions */}
            <View className="flex-row items-start mb-6 px-1">
              <TouchableOpacity
                onPress={() => setAgreed(!agreed)}
                activeOpacity={0.8}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className={`w-5 h-5 border rounded-md mt-0.5 mr-3 items-center justify-center ${
                  agreed ? 'bg-[#CC0000] border-[#CC0000]' : 'border-zinc-500 bg-black/40'
                }`}
              >
                {agreed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
              </TouchableOpacity>
              <Text className="text-zinc-400 text-xs flex-1 leading-5">
                By creating an account, you agree to our{' '}
                <Text className="text-[#EF4444] font-semibold">Terms of Service</Text> and{' '}
                <Text className="text-[#EF4444] font-semibold">Privacy Policy</Text>.
              </Text>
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
    </KeyboardAvoidingView>
  );
}
