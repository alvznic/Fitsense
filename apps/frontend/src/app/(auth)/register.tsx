import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../services/api';
import { saveAuthToken, saveUser } from '../../services/auth';

export default function RegisterScreen() {
  const router = useRouter();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async () => {
    if (!firstName || !lastName || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    
    if (!agreed) {
      Alert.alert('Terms & Conditions', 'You must agree to the Terms of Service and Privacy Policy to continue.');
      return;
    }

    try {
      setIsLoading(true);
      const response = await api.post('/auth/register', {
        firstName,
        lastName,
        email,
        password,
      });

      const { access_token, user } = response.data;
      
      // Store token and user data locally
      await saveAuthToken(access_token);
      await saveUser(user);

      Alert.alert('Account Created', 'Welcome to FitSense!');
      // Navigate to Onboarding Phase 1
      router.replace('/(onboarding)/gender');
    } catch (error: any) {
      console.error('Registration error:', error);
      const message = error.response?.data?.message || 'Registration failed. Please try again.';
      Alert.alert('Registration Failed', Array.isArray(message) ? message[0] : message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-[#F5F5F5]"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="px-6 pt-16">
        
        {/* Top Header / Logo */}
        <View className="items-center mb-8 relative">
          <Text className="text-2xl font-bold text-[#990F02] tracking-tighter italic">FITSENSE</Text>
        </View>

        {/* Progress Bar (Step 1) */}
        <View className="w-full h-2 bg-gray-300 rounded-full mb-8 relative">
          <View className="absolute left-0 top-0 bottom-0 w-1/6 bg-[#990F02] rounded-full" />
        </View>

        {/* Title */}
        <View className="mb-8">
          <Text className="text-3xl font-bold text-gray-900 mb-2">Create Your Account</Text>
          <Text className="text-gray-500 text-sm">Join the elite network for personalized performance</Text>
        </View>

        {/* Form Inputs */}
        <View className="space-y-4 mb-6">
          {/* First Name & Last Name */}
          <View className="flex-row justify-between mb-4">
            <View className="flex-1 mr-2">
              <Text className="text-gray-900 font-semibold text-xs mb-2">First Name</Text>
              <View className="bg-[#EAEAEA] rounded-xl px-4 py-4">
                <TextInput 
                  placeholder="Carl"
                  placeholderTextColor="#9CA3AF"
                  value={firstName}
                  onChangeText={setFirstName}
                  className="text-gray-900 text-base"
                />
              </View>
            </View>
            <View className="flex-1 ml-2">
              <Text className="text-gray-900 font-semibold text-xs mb-2">Last Name</Text>
              <View className="bg-[#EAEAEA] rounded-xl px-4 py-4">
                <TextInput 
                  placeholder="Sampan"
                  placeholderTextColor="#9CA3AF"
                  value={lastName}
                  onChangeText={setLastName}
                  className="text-gray-900 text-base"
                />
              </View>
            </View>
          </View>

          {/* Email Address */}
          <View className="mb-4">
            <Text className="text-gray-900 font-semibold text-xs mb-2">Email Address</Text>
            <View className="bg-[#EAEAEA] rounded-xl px-4 py-4">
              <TextInput 
                placeholder="your@gmail.com"
                placeholderTextColor="#9CA3AF"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                className="text-gray-900 text-base"
              />
            </View>
          </View>

          {/* Set Password */}
          <View className="mb-4">
            <Text className="text-gray-900 font-semibold text-xs mb-2">Set Password</Text>
            <View className="bg-[#EAEAEA] rounded-xl flex-row items-center px-4">
              <TextInput 
                className="flex-1 py-4 text-gray-900 text-base"
                placeholder="Minimum of 6 characters"
                placeholderTextColor="#9CA3AF"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="p-2">
                <Ionicons name={showPassword ? "eye" : "eye-off"} size={20} color="#6B7280" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Terms and Conditions */}
        <View className="flex-row items-start mb-8 px-1">
          <TouchableOpacity 
            onPress={() => setAgreed(!agreed)}
            className={`w-5 h-5 border rounded mt-0.5 mr-3 flex items-center justify-center ${agreed ? 'bg-[#990F02] border-[#990F02]' : 'border-gray-400 bg-transparent'}`}
          >
            {agreed && <Ionicons name="checkmark" size={14} color="white" />}
          </TouchableOpacity>
          <Text className="text-gray-500 text-xs flex-1 leading-5">
            By creating an account, you agree to our <Text className="text-[#990F02] font-semibold">Terms of Service</Text> and <Text className="text-[#990F02] font-semibold">Privacy Policy</Text>.
          </Text>
        </View>

        {/* Create Account Button */}
        <TouchableOpacity 
          onPress={handleRegister}
          disabled={isLoading}
          className={`rounded-xl py-4 items-center shadow-md mb-8 ${isLoading ? 'bg-gray-400' : 'bg-[#990F02]'}`}
        >
          {isLoading ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text className="text-white font-bold text-lg">Create Account</Text>
          )}
        </TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}
