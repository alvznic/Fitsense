import { View, Text, TouchableOpacity, Alert, ActivityIndicator, ImageBackground, Image } from 'react-native';
import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { api } from '../../services/api';
import { saveAuthToken, saveUser, saveRefreshToken } from '../../services/auth';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export default function LoginScreen() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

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
      const idToken = userInfo.data?.idToken;

      if (!idToken) throw new Error('No ID token found');

      const response = await api.post('/auth/google', { idToken, intent: 'login' });

      await saveAuthToken(response.data.access_token);
      if (response.data.refresh_token) {
        await saveRefreshToken(response.data.refresh_token);
      }
      await saveUser(response.data.user);

      if (response.data.user.hasCompletedOnboarding) {
        router.replace('/(customers)/(tabs)');
      } else {
        router.replace('/(onboarding)/gender');
      }
    } catch (error: any) {
      console.error('Google Login error:', error);
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Error', 'Google Play Services not available or outdated.');
      } else if (error.code !== statusCodes.SIGN_IN_CANCELLED && error.code !== statusCodes.IN_PROGRESS) {
        const errorMessage = error.response?.data?.message || error.message || 'An unexpected error occurred';
        Alert.alert('Google Login Failed', errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-black">
      {/* Full Screen Background Image */}
      <ImageBackground
        source={{ uri: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=1000&auto=format&fit=crop' }}
        className="absolute w-full h-full"
        resizeMode="cover"
      >
        {/* Dark Gradient Overlay */}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.6)', 'rgba(10,10,10,1)', 'rgba(10,10,10,1)']}
          locations={[0, 0.4, 0.75, 1]}
          className="absolute w-full h-full"
        />
      </ImageBackground>

      <View className="flex-1 px-8 pt-16 pb-10 justify-between">

        {/* Top Centered Logo Pill */}
        <View className="items-center">
          <View className="bg-white/95 px-5 py-2 rounded-full shadow-lg border border-white/20 flex-row items-center">
            <Image
              source={require('../../../assets/images/logo-fitsense.png')}
              className="w-52 h-14"
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Bottom Content Area */}
        <View className="w-full">

          {/* Bold Header Typography */}
          <View className="mb-6">
            <Text
              className="font-black text-white tracking-tighter uppercase"
              style={{ fontSize: 48, lineHeight: 48 }}
            >
              MOVE SMARTER.
            </Text>
            <Text
              className="font-black text-[#CC0000] tracking-tighter uppercase"
              style={{ fontSize: 48, lineHeight: 48 }}
            >
              TRAIN BETTER.
            </Text>
            <Text
              className="font-black text-white tracking-tighter uppercase"
              style={{ fontSize: 48, lineHeight: 48 }}
            >
              FEEL STRONGER.
            </Text>
          </View>

          {/* Subtext */}
          <Text className="text-gray-300 text-base mb-10 leading-relaxed pr-6 font-medium">
            Join thousands of athletes tracking their progress, smashing goals, and building habits that last.
          </Text>

          {/* Divider */}
          <View className="flex-row items-center mb-8">
            <View className="flex-1 h-[1px] bg-gray-800" />
            <Text className="text-gray-500 text-xs font-bold tracking-widest px-4">GET STARTED</Text>
            <View className="flex-1 h-[1px] bg-gray-800" />
          </View>

          {/* Google Button */}
          <TouchableOpacity
            onPress={handleGoogleLogin}
            disabled={isLoading}
            activeOpacity={0.8}
            className="bg-white rounded-full flex-row items-center justify-center py-4 px-6 w-full shadow-lg"
          >
            {isLoading ? (
              <ActivityIndicator color="#000000" />
            ) : (
              <>
                <Ionicons name="logo-google" size={24} color="#000000" />
                <Text className="text-black font-extrabold text-lg ml-3 tracking-wide">
                  Continue with Google
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* Terms and Privacy Footer */}
          <View className="mt-8 items-center">
            <Text className="text-center text-gray-500 text-xs leading-relaxed">
              By continuing, you agree to our <Text className="text-white font-bold underline">Terms of Service</Text>
            </Text>
            <Text className="text-center text-gray-500 text-xs leading-relaxed mt-1">
              and <Text className="text-white font-bold underline">Privacy Policy</Text>.
            </Text>
          </View>

        </View>
      </View>
    </View>
  );
}
