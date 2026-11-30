import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../auth/AuthProvider';
import { ApiError } from '../api/client';
import { colors } from '../theme/colors';
import { LogoBadge } from '../components/Logo';
import { Field, PrimaryButton, ErrorText, Screen } from '../components/ui';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return;
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
      router.replace('/');
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'Invalid email or password.' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Card Container */}
          <View
            style={{
              backgroundColor: '#15120E',
              borderRadius: 24,
              borderWidth: 1,
              borderColor: colors.cardBorder,
              overflow: 'hidden',
              padding: 24,
              gap: 16,
            }}
          >
            {/* Top Brand Banner */}
            <View style={{ alignItems: 'center', gap: 6 }}>
              <LogoBadge detail="full" size={88} />
              <Text style={{ color: colors.gold, letterSpacing: 4, fontSize: 11, fontWeight: '800', marginTop: 4 }}>
                MR. BIRIYANI
              </Text>
              <Text style={{ color: colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' }}>
                Welcome <Text style={{ color: colors.gold }}>Back</Text>
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center' }}>
                Sign in with your email and password.
              </Text>
            </View>

            <View style={{ gap: 14 }}>
              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                placeholder="Enter your email"
              />
              <View style={{ gap: 6 }}>
                <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '600' }}>Password</Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: colors.surface,
                    borderColor: colors.cardBorder,
                    borderWidth: 1,
                    borderRadius: 12,
                    paddingHorizontal: 14,
                  }}
                >
                  <TextInput
                    accessibilityLabel="Password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    placeholderTextColor="#6B6B6B"
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      color: colors.text,
                      fontSize: 15,
                    }}
                  />
                  <Pressable
                    onPress={() => setShowPassword(!showPassword)}
                    hitSlop={8}
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color={colors.textMuted}
                    />
                  </Pressable>
                </View>
              </View>

              <ErrorText message={error} />
              <PrimaryButton
                title={busy ? 'Authenticating…' : 'Sign in'}
                onPress={submit}
                disabled={busy || !email.trim() || !password}
                icon={<Ionicons name="log-in" size={17} color={colors.onGold} />}
              />
              {busy && <ActivityIndicator color={colors.gold} />}
            </View>

            {/* Navigation Links */}
            <View style={{ alignItems: 'center', gap: 10, marginTop: 4 }}>
              <Link href="/register" asChild>
                <Pressable accessibilityRole="link">
                  <Text style={{ color: colors.gold, fontWeight: '700', fontSize: 13 }}>
                    New here? <Text style={{ textDecorationLine: 'underline' }}>Create an account</Text>
                  </Text>
                </Pressable>
              </Link>

              <Pressable accessibilityRole="button" onPress={() => router.push('/home')} hitSlop={8}>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>← Back to Home / Explore Dishes</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}
