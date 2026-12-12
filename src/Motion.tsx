import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Platform, Pressable,
  type PressableProps, type StyleProp, type ViewStyle,
} from 'react-native';

const ReducedMotionContext = createContext(true);

export function MotionProvider({ children }: { children: ReactNode }) {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof globalThis.matchMedia === 'function') {
      const query = globalThis.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(query.matches);
      update();
      query.addEventListener('change', update);
      return () => query.removeEventListener('change', update);
    }

    let active = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      receivedChange = true;
      setReduced(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (active && !receivedChange) setReduced(enabled);
      })
      .catch(() => {
        if (active && !receivedChange) setReduced(true);
      });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return <ReducedMotionContext.Provider value={reduced}>{children}</ReducedMotionContext.Provider>;
}

export function useReducedMotion(): boolean {
  return useContext(ReducedMotionContext);
}

export function useAnimatedPosition(target: number, duration = 230): Animated.Value {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(target)).current;

  useEffect(() => {
    if (reduced) {
      value.setValue(target);
      return;
    }
    const transition = Animated.timing(value, {
      toValue: target,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    transition.start();
    return () => transition.stop();
  }, [duration, reduced, target, value]);

  return value;
}

type FeedbackProps = Pick<PressableProps, 'accessibilityRole' | 'accessibilityState' | 'accessibilityLabel' | 'aria-expanded' | 'disabled' | 'onPress'> & {
  style: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function FeedbackButton({ children, style, ...props }: FeedbackProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduced || props.disabled) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [props.disabled, reduced, scale]);

  function animatePress(pressed: boolean) {
    if (reduced) return;
    Animated.timing(scale, {
      toValue: pressed ? 0.975 : 1,
      duration: pressed ? 95 : 175,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }

  return (
    <Pressable {...props} onPressIn={() => animatePress(true)} onPressOut={() => animatePress(false)}>
      {({ pressed }) => (
        <Animated.View style={[style, pressed && { opacity: 0.88 }, { transform: [{ scale }] }]}>
          {children}
        </Animated.View>
      )}
    </Pressable>
  );
}

export function MotionSection({
  children,
  style,
  animate = true,
  direction = 0,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  animate?: boolean;
  direction?: -1 | 0 | 1;
}) {
  const reduced = useReducedMotion();
  const shouldAnimate = animate && !reduced;
  const progress = useRef(new Animated.Value(shouldAnimate ? 0 : 1)).current;

  useEffect(() => {
    if (!shouldAnimate) {
      progress.setValue(1);
      return;
    }

    progress.setValue(0);
    const transition = Animated.timing(progress, {
      toValue: 1,
      duration: direction === 0 ? 190 : 230,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    transition.start();
    return () => transition.stop();
  }, [direction, progress, shouldAnimate]);

  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [direction === 0 ? 6 : direction * 24, 0] });
  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [direction === 0 ? 0.5 : 0.38, 1] });
  const transform = direction === 0 ? [{ translateY: offset }] : [{ translateX: offset }];
  return (
    <Animated.View style={[style, { opacity, transform }]}>
      {children}
    </Animated.View>
  );
}
