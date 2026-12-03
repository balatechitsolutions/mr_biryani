import React from 'react';
import { Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { BrandLogo, LogoBadge } from './Logo';

export interface BrandProps {
  onPress?: () => void;
  compact?: boolean;
  showText?: boolean;
  tone?: 'dark' | 'light' | 'gold';
  style?: StyleProp<ViewStyle>;
  height?: number;
  size?: number;
}

export function Brand({
  onPress,
  compact = false,
  showText = true,
  tone = 'dark',
  style,
  height,
  size,
}: BrandProps) {
  const router = useRouter();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      router.push('/home');
    }
  };

  const resolvedHeight = height ?? (compact ? 36 : 46);
  const resolvedSize = size ?? (compact ? 36 : 48);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Mr. Biriyani Home"
      onPress={handlePress}
      style={[{ flexDirection: 'row', alignItems: 'center' }, style]}
    >
      {showText ? (
        <BrandLogo
          tone={tone}
          height={resolvedHeight}
        />
      ) : (
        <LogoBadge
          detail="simple"
          size={resolvedSize}
        />
      )}
    </Pressable>
  );
}

export default Brand;
