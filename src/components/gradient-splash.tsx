 import { LinearGradient } from 'expo-linear-gradient';
 import * as SplashScreen from 'expo-splash-screen';
 import { useState } from 'react';
 import { Dimensions, StyleSheet, View } from 'react-native';
 import Animated, { Easing, Keyframe } from 'react-native-reanimated';
 import { scheduleOnRN } from 'react-native-worklets';

 const DURATION = 600;

 export function GradientSplashOverlay() {
   const [animate, setAnimate] = useState(false);
   const [visible, setVisible] = useState(true);

   if (!visible) return null;

   const splashKeyframe = new Keyframe({
     0: {
       transform: [{ scale: 1 }],
       opacity: 1,
     },
     20: {
       opacity: 1,
     },
     70: {
       opacity: 0,
       easing: Easing.elastic(0.7),
     },
     100: {
       opacity: 0,
       transform: [{ scale: 1 }],
       easing: Easing.elastic(0.7),
     },
   });

   return animate ? (
     <Animated.View
       entering={splashKeyframe.duration(DURATION).withCallback((finished) => {
         'worklet';
         if (finished) {
           scheduleOnRN(setVisible, false);
         }
       })}
       style={styles.splashOverlay}>
       <LinearGradient
         colors={['#2F2BAE', '#6F63F5', '#CBBDFF']}
         locations={[0, 0.55, 1]}
         start={{ x: 0.2, y: 0 }}
         end={{ x: 0.8, y: 1 }}
         style={styles.gradientBackground}>
         <View style={styles.splashContainer} />
       </LinearGradient>
     </Animated.View>
   ) : (
     <View
       onLayout={() => {
         SplashScreen.hideAsync().finally(() => {
           setAnimate(true);
         });
       }}
       style={styles.splashOverlay}>
       <LinearGradient
         colors={['#2F2BAE', '#6F63F5', '#CBBDFF']}
         locations={[0, 0.55, 1]}
         start={{ x: 0.2, y: 0 }}
         end={{ x: 0.8, y: 1 }}
         style={styles.gradientBackground}>
         <View style={styles.splashContainer} />
       </LinearGradient>
     </View>
   );
 }

 const styles = StyleSheet.create({
   gradientBackground: {
     flex: 1,
     width: '100%',
   },
   splashOverlay: {
     ...StyleSheet.absoluteFill,
     alignItems: 'center',
     justifyContent: 'center',
     zIndex: 1000,
   },
   splashContainer: {
     width: Dimensions.get('screen').width,
     height: Dimensions.get('screen').height,
   },
 });

