import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, Keyboard, PanResponder, Platform, TextInput, useWindowDimensions } from 'react-native';
import { useReducedMotion } from './Motion';
import { horizontalDrag, swipeTarget } from './swipe';

type Props = { index: number; total: number; select: (index: number) => void; children: ReactNode };

export function SwipeTabs({ index, total, select, children }: Props) {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const offset = useRef(new Animated.Value(0)).current;
  const latest = useRef({ index, total, select, width, reduced });
  useEffect(() => { latest.current = { index, total, select, width, reduced }; }, [index, total, select, width, reduced]);
  useEffect(() => { offset.setValue(0); }, [index, reduced, width, offset]);

  const responder = useMemo(() => {
    function reset() {
      if (latest.current.reduced) return offset.setValue(0);
      Animated.spring(offset, { toValue: 0, useNativeDriver: Platform.OS !== 'web', stiffness: 335, damping: 31, mass: 0.8 }).start();
    }

    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) => {
        if (Keyboard.isVisible() || TextInput.State.currentlyFocusedInput?.()) return false;
        return horizontalDrag(gesture.dx, gesture.dy, gesture.numberActiveTouches);
      },
      onPanResponderGrant: () => offset.stopAnimation(),
      onPanResponderMove: (_, { dx }) => {
        const state = latest.current;
        if (state.reduced) return;
        const edge = (dx > 0 && state.index === 0) || (dx < 0 && state.index === state.total - 1);
        const delta = Math.min(90, Math.abs(dx) * (edge ? 0.12 : 0.48));
        offset.setValue(Math.sign(dx) * delta);
      },
      onPanResponderRelease: (_, { dx, dy, vx }) => {
        const state = latest.current;
        const target = swipeTarget(state.index, state.total, dx, dy, vx, state.width);
        if (target === state.index) return reset();
        offset.setValue(0);
        state.select(target);
      },
      onPanResponderTerminate: reset,
    });
  }, [offset]);

  return (
    <Animated.View {...responder.panHandlers} style={{ transform: [{ translateX: offset }] }}>
      {children}
    </Animated.View>
  );
}
