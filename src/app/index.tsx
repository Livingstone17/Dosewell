import { ThemedText } from '@/components/themed-text';
import { WebBadge } from '@/components/web-badge';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import * as Device from 'expo-device';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function getDevMenuHint() {
  if (Platform.OS === 'web') {
    return <ThemedText type="small">use browser devtools</ThemedText>;
  }
  if (Device.isDevice) {
    return (
      <ThemedText type="small">
        shake device or press <ThemedText type="code">m</ThemedText> in terminal
      </ThemedText>
    );
  }
  const shortcut = Platform.OS === 'android' ? 'cmd+m (or ctrl+m)' : 'cmd+d';
  return (
    <ThemedText type="small">
      press <ThemedText type="code">{shortcut}</ThemedText>
    </ThemedText>
  );
}

export default function HomeScreen() {
  return (
    <LinearGradient
      colors={['#2F2BAE', '#6F63F5', '#CBBDFF']}
      locations={[0, 0.55, 1]} // helps get the blue -> violet -> lavender feel
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}     // diagonal-ish gradient
      style={styles.root}
    >
      <SafeAreaView style={styles.safeArea}>
        <View className="icon" style={styles.topIcons}>
          <View><Text>Logo</Text></View>
          <View><Text></Text></View>
        </View>

        {Platform.OS === 'web' && <WebBadge />}
      </SafeAreaView>
    </LinearGradient>



  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    flexDirection: 'row',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.three,
    maxWidth: MaxContentWidth,
  },
  topIcons: {
    justifyContent: 'space-between'
  },
  heroSection: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  code: {
    textTransform: 'uppercase',
  },
  stepContainer: {
    gap: Spacing.three,
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    borderRadius: Spacing.four,
  },
  root: {
    flex: 1,
    overflow: 'hidden', // clips gradient to rounded corners
    borderRadius: 36, // if it's the phone/card container
  },
  content: {
    flex: 1,
    padding: 24,
  },
  title: {
    color: '#fff',
    fontSize: 34,
    fontWeight: '700',
  },
});
