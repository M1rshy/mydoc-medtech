import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Keyboard, PanResponder, Platform, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from './Motion';
import { horizontalDrag, swipePosition, swipeTarget } from './swipe';

type Props = {
  index: number;
  position: Animated.Value;
  select: (index: number) => void;
  children: ReactNode[];
};

// One progress value drives both the full-width pages and the tab bar.
export function SwipeTabs({ index, position, select, children }: Props) {
  const { width: screen } = useWindowDimensions();
  const [width, setWidth] = useState(screen);
  const [stretch, setStretch] = useState(false);
  const total = children.length;
  const reduced = useReducedMotion();
  const latest = useRef({ index, total, select, width, reduced });
  const dragging = useRef(false);
  const pages = useRef<(React.ComponentRef<typeof View> | null)[]>([]);
  useLayoutEffect(() => {
    // The inactive panels stay mounted for scroll position and form state.
    if (Platform.OS === 'web') pages.current.forEach((page, i) => {
      const element = page as unknown as HTMLElement | null;
      if (element) element.inert = i !== index;
    });
  }, [index, total]);
  const oldIndex = useRef(index);

  const settle = useMemo(() => (target: number, immediate = false) => {
    position.stopAnimation();
    if (latest.current.reduced || immediate) {
      position.setValue(target);
      setStretch(false);
      return;
    }
    setStretch(true);
    Animated.timing(position, {
      toValue: target,
      duration: 245,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => { if (finished && !dragging.current) setStretch(false); });
  }, [position]);

  useLayoutEffect(() => { latest.current = { index, total, select, width, reduced }; });
  useLayoutEffect(() => {
    if (Math.abs(oldIndex.current - index) > 1) {
      // Skip intermediate sections on a direct tap between distant tabs.
      position.setValue(index + Math.sign(oldIndex.current - index) * 0.12);
    }
    settle(index, index === oldIndex.current);
    oldIndex.current = index;
    return () => position.stopAnimation();
  }, [index, position, reduced, settle, width]);

  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) => {
      if (Keyboard.isVisible() || TextInput.State.currentlyFocusedInput?.()) return false;
      return horizontalDrag(g.dx, g.dy, g.numberActiveTouches);
    },
    onPanResponderGrant: () => {
      dragging.current = true;
      position.stopAnimation();
      if (!latest.current.reduced) setStretch(true);
    },
    onPanResponderMove: (_, { dx, numberActiveTouches }) => {
      const state = latest.current;
      if (state.reduced || numberActiveTouches !== 1) return;
      position.setValue(swipePosition(state.index, state.total, dx, state.width));
    },
    onPanResponderRelease: (_, { dx, dy, vx }) => {
      dragging.current = false;
      const state = latest.current;
      const target = swipeTarget(state.index, state.total, dx, dy, vx, state.width);
      if (target === state.index) settle(target);
      else state.select(target);
    },
    onPanResponderTerminate: () => { dragging.current = false; settle(latest.current.index); },
  }), [position, settle]);

  const translateX = useMemo(() => Animated.multiply(position, -width), [position, width]);
  return (
    <View {...responder.panHandlers} style={styles.viewport}
      onLayout={event => { const w = event.nativeEvent.layout.width; if (w > 0) setWidth(w); }}>
      <Animated.View style={[styles.pages, { width: width * total, transform: [{ translateX }] }]}>
        {children.map((child, i) => (
          <View key={i} ref={el => { pages.current[i] = el; }} style={{ width, opacity: stretch || i === index ? 1 : 0 }}
            pointerEvents={i === index ? 'auto' : 'none'}
            accessibilityElementsHidden={i !== index}
            importantForAccessibility={i === index ? 'auto' : 'no-hide-descendants'}
            aria-hidden={i !== index}>
            {child}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, overflow: 'hidden', ...Platform.select({ web: { touchAction: 'pan-y' as const, userSelect: 'none' as const } }) },
  pages: { flex: 1, flexDirection: 'row', alignSelf: 'flex-start' },
});
