import { View, Text, TextInput, TouchableOpacity, Image, KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { Link, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { api } from '../../services/api';
import { saveAuthToken, saveUser } from '../../services/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    try {
      setIsLoading(true);
      const response = await api.post('/auth/login', {
        email,
        password,
      });

      // Store token and user data locally
      await saveAuthToken(response.data.access_token);
      await saveUser(response.data.user);
      
      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Login error:', error);
      const message = error.response?.data?.message || 'Login failed. Please check your credentials.';
      Alert.alert('Login Failed', Array.isArray(message) ? message[0] : message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setIsLoading(true);
      await GoogleSignin.hasPlayServices();
      
      // Force account picker by signing out first if already signed in
      const isSignedIn = GoogleSignin.hasPreviousSignIn();
      if (isSignedIn) {
        try {
          await GoogleSignin.signOut();
        } catch (e) {
          // ignore sign out errors
        }
      }

      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo.data?.idToken;

      if (!idToken) {
        throw new Error('No ID token found');
      }

      const response = await api.post('/auth/google', { idToken });

      await saveAuthToken(response.data.access_token);
      await saveUser(response.data.user);
      
      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Google Login error:', error);
      if (error.code === statusCodes.SIGN_IN_CANCELLED) {
        // user cancelled the login flow
      } else if (error.code === statusCodes.IN_PROGRESS) {
        // operation (e.g. sign in) is in progress already
      } else if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Error', 'Google Play Services not available or outdated.');
      } else {
        Alert.alert('Google Login Failed', error.message || 'An unexpected error occurred');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-[#F3F4F6]"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="px-6 pt-20">
        {/* Logo Section */}
        <View className="items-center mb-10">
          <Text className="text-4xl font-bold text-[#990F02] tracking-tighter">FITSENSE</Text>
        </View>

        {/* Title */}
        <View className="items-center mb-8">
          <Text className="text-3xl font-extrabold text-gray-900 mb-2">Login</Text>
          <View className="flex-row">
            <Text className="text-gray-500">Don't have an account? </Text>
            <Link href="/(auth)/register" asChild>
              <TouchableOpacity>
                <Text className="text-[#990F02] font-bold">Sign Up</Text>
              </TouchableOpacity>
            </Link>
          </View>
        </View>

        {/* Form Inputs */}
        <View className="space-y-4 mb-4">
          <View>
            <Text className="text-gray-500 text-sm mb-1 ml-1">Email</Text>
            <TextInput 
              className="bg-white rounded-xl px-4 py-4 text-gray-900 shadow-sm"
              placeholder="your@gmail.com"
              placeholderTextColor="#9CA3AF"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View>
            <Text className="text-gray-500 text-sm mb-1 ml-1">Password</Text>
            <View className="bg-white rounded-xl flex-row items-center px-4 shadow-sm">
              <TextInput 
                className="flex-1 py-4 text-gray-900"
                placeholder="********"
                placeholderTextColor="#9CA3AF"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="p-2">
                <Text className="text-gray-400">{showPassword ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Remember Me & Forgot Password */}
        <View className="flex-row justify-between items-center mb-8 px-1">
          <View className="flex-row items-center">
            <View className="w-4 h-4 border border-gray-400 rounded mr-2" />
            <Text className="text-gray-500 text-sm">Remember me</Text>
          </View>
          <TouchableOpacity>
            <Text className="text-[#990F02] text-sm font-bold">Forgot Password ?</Text>
          </TouchableOpacity>
        </View>

        {/* Log In Button */}
        <TouchableOpacity 
          onPress={handleLogin}
          disabled={isLoading}
          className={`rounded-xl py-4 items-center shadow-md mb-8 ${isLoading ? 'bg-gray-400' : 'bg-[#990F02]'}`}
        >
          {isLoading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white font-bold text-lg">Log In</Text>
          )}
        </TouchableOpacity>

        {/* Or Divider */}
        <View className="flex-row items-center mb-8">
          <View className="flex-1 h-[1px] bg-gray-300" />
          <Text className="mx-4 text-gray-400">Or</Text>
          <View className="flex-1 h-[1px] bg-gray-300" />
        </View>

        {/* Social Login Buttons */}
        <View className="space-y-4 pb-10">
          <TouchableOpacity 
            onPress={handleGoogleLogin}
            disabled={isLoading}
            className={`rounded-xl flex-row items-center justify-center py-4 shadow-sm border border-gray-100 ${isLoading ? 'bg-gray-200' : 'bg-white'}`}
          >
            <Text className="text-gray-800 font-bold ml-2">Continue with Google</Text>
          </TouchableOpacity>
          <TouchableOpacity className="bg-white rounded-xl flex-row items-center justify-center py-4 shadow-sm border border-gray-100 mt-4">
            <Text className="text-gray-800 font-bold ml-2">Continue with Facebook</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
