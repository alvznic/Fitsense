import { View, Text, TouchableOpacity, Alert, ActivityIndicator, ImageBackground, Image, TextInput, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { api } from '../../services/api';
import { persistAuthenticatedSession } from '../../services/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export default function LoginScreen() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  
  // Local Auth State
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  const handleLocalAuth = async () => {
    if (!email || !password || (isRegistering && (!firstName || !lastName))) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    try {
      setIsLoading(true);
      const endpoint = isRegistering ? '/auth/register' : '/auth/login';
      const payload = isRegistering 
        ? { email, password, firstName, lastName }
        : { email, password };

      const response = await api.post(endpoint, payload);

      await persistAuthenticatedSession(response.data);

      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Local Auth error:', error);
      const errorMessage = error.response?.data?.message || 'Authentication failed. Please try again.';
      Alert.alert('Login Failed', Array.isArray(errorMessage) ? errorMessage.join('\n') : errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true);
      await GoogleSignin.hasPlayServices();

      const isSignedIn = GoogleSignin.hasPreviousSignIn();
      if (isSignedIn) {
        try {
          await GoogleSignin.signOut();
        } catch (e) { }
      }

      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo.data?.idToken || (userInfo as any)?.idToken;

      if (!idToken) throw new Error('No ID token found');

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
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
      className="flex-1 bg-black"
    >
      {/* Full Screen Background Image */}
      <ImageBackground
        source={{ uri: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=1000&auto=format&fit=crop' }}
        className="absolute w-full h-full"
        resizeMode="cover"
      >
        {/* Dark Gradient Overlay */}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.6)', 'rgba(10,10,10,1)', 'rgba(10,10,10,1)']}
          locations={[0, 0.4, 0.65, 1]}
          className="absolute w-full h-full"
        />
      </ImageBackground>

      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <View className="flex-1 px-8 pt-16 pb-10 justify-between">
          
          {/* Top Centered Logo Pill */}
          <View className="items-center mt-4">
            <View className="bg-white/95 px-5 py-2 rounded-full shadow-lg border border-white/20 flex-row items-center">
              <Image
                source={require('../../../assets/images/logo-fitsense.png')}
                className="w-40 h-10"
                resizeMode="contain"
              />
            </View>
          </View>

          {/* Bottom Content Area */}
          <View className="w-full mt-auto">

            {/* Bold Header Typography */}
            <View className="mb-6">
              <Text className="font-black text-white tracking-tighter uppercase text-[40px] leading-[40px]">
                MOVE SMARTER.
              </Text>
              <Text className="font-black text-[#CC0000] tracking-tighter uppercase text-[40px] leading-[40px]">
                TRAIN BETTER.
              </Text>
            </View>

            {/* Input Form */}
            <View className="bg-white/10 p-5 rounded-3xl border border-white/10 mb-6">
              {isRegistering && (
                <View className="flex-row justify-between mb-3">
                  <TextInput
                    placeholder="First Name"
                    placeholderTextColor="#9ca3af"
                    value={firstName}
                    onChangeText={setFirstName}
                    className="bg-black/50 text-white flex-1 mr-2 rounded-xl px-4 py-3 font-semibold"
                  />
                  <TextInput
                    placeholder="Last Name"
                    placeholderTextColor="#9ca3af"
                    value={lastName}
                    onChangeText={setLastName}
                    className="bg-black/50 text-white flex-1 ml-2 rounded-xl px-4 py-3 font-semibold"
                  />
                </View>
              )}

              <TextInput
                placeholder="Email Address"
                placeholderTextColor="#9ca3af"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                className="bg-black/50 text-white rounded-xl px-4 py-3 font-semibold mb-3"
              />

              <TextInput
                placeholder="Password"
                placeholderTextColor="#9ca3af"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                className="bg-black/50 text-white rounded-xl px-4 py-3 font-semibold mb-5"
              />

              <TouchableOpacity
                onPress={handleLocalAuth}
                disabled={isLoading}
                activeOpacity={0.8}
                className="bg-[#CC0000] rounded-xl flex-row items-center justify-center py-4 shadow-lg"
              >
                {isLoading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text className="text-white font-extrabold text-[15px] tracking-wide">
                    {isRegistering ? 'CREATE ACCOUNT' : 'SIGN IN'}
                  </Text>
                )}
              </TouchableOpacity>

              <View className="flex-row justify-center items-center mt-4">
                <Text className="text-gray-400 text-xs font-semibold mr-1">
                  {isRegistering ? 'Already have an account?' : "Don't have an account?"}
                </Text>
                <TouchableOpacity onPress={() => setIsRegistering(!isRegistering)}>
                  <Text className="text-white text-xs font-bold underline">
                    {isRegistering ? 'Log in' : 'Sign up'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Divider */}
            <View className="flex-row items-center mb-6">
              <View className="flex-1 h-[1px] bg-gray-800" />
              <Text className="text-gray-500 text-[10px] font-bold tracking-widest px-4">OR CONTINUE WITH</Text>
              <View className="flex-1 h-[1px] bg-gray-800" />
            </View>

            {/* Google Button */}
            <TouchableOpacity
              onPress={handleGoogleLogin}
              disabled={isLoading}
              activeOpacity={0.8}
              className="bg-white rounded-2xl flex-row items-center justify-center py-3 w-full shadow-lg"
            >
              <Ionicons name="logo-google" size={20} color="#000000" />
              <Text className="text-black font-extrabold text-[14px] ml-2 tracking-wide">
                Google
              </Text>
            </TouchableOpacity>

          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

