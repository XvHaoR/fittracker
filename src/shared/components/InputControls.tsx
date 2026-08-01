import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { clampValue, decimalPlaces, stepperRound } from './inputMath';

// ---------------------------------------------------------------------------
// Stepper — [−] value [+], large tap targets, bound-aware, float-safe.
// ---------------------------------------------------------------------------

export interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  decimals?: number;
  suffix?: string;
  size?: 'md' | 'lg';
  testID?: string;
}

export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  decimals,
  suffix,
  size = 'md',
  testID,
}: StepperProps) {
  const d = decimals ?? decimalPlaces(step);
  const atMin = value <= min + Number.EPSILON;
  const atMax = value >= max - Number.EPSILON;
  const buttonSize = size === 'lg' ? 56 : 44;

  const stepBy = useCallback(
    (delta: number) => {
      onChange(clampValue(stepperRound(value + delta * step, step, d), min, max));
    },
    [value, step, d, min, max, onChange]
  );

  return (
    <View style={[styles.stepperRow, { minHeight: buttonSize }]} testID={testID}>
      <TouchableOpacity
        style={[
          styles.stepperButton,
          { width: buttonSize, height: buttonSize },
          atMin && styles.stepperButtonDisabled,
        ]}
        onPress={() => stepBy(-1)}
        disabled={atMin}
        hitSlop={6}
        accessibilityLabel="减少"
      >
        <Text style={styles.stepperButtonText}>−</Text>
      </TouchableOpacity>
      <Text style={[styles.stepperValue, size === 'lg' && styles.stepperValueLg]}>
        {value.toFixed(d)}
        {suffix ? <Text style={styles.stepperSuffix}> {suffix}</Text> : null}
      </Text>
      <TouchableOpacity
        style={[
          styles.stepperButton,
          { width: buttonSize, height: buttonSize },
          atMax && styles.stepperButtonDisabled,
        ]}
        onPress={() => stepBy(1)}
        disabled={atMax}
        hitSlop={6}
        accessibilityLabel="增加"
      >
        <Text style={styles.stepperButtonText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

// ---------------------------------------------------------------------------
// WheelPicker — vertical snap wheel (iOS-picker look) for bounded value lists.
// ---------------------------------------------------------------------------

export interface WheelPickerProps {
  items: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  itemHeight?: number;
  visibleCount?: number;
  testID?: string;
}

export function WheelPicker({
  items,
  selectedIndex,
  onSelect,
  itemHeight = 44,
  visibleCount = 5,
  testID,
}: WheelPickerProps) {
  const scrollRef = useRef<ScrollView>(null);
  const committedRef = useRef(selectedIndex);
  const didInitRef = useRef(false);

  const pad = ((visibleCount - 1) / 2) * itemHeight;

  const clamp = useCallback(
    (index: number) => Math.max(0, Math.min(items.length - 1, index)),
    [items.length]
  );

  const commitIndex = useCallback(
    (index: number) => {
      const c = clamp(index);
      if (c !== committedRef.current) {
        committedRef.current = c;
        onSelect(c);
      }
    },
    [clamp, onSelect]
  );

  const indexFromOffset = useCallback((y: number) => Math.round(y / itemHeight), [itemHeight]);

  const handleLayout = useCallback(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    const target = clamp(selectedIndex);
    committedRef.current = target;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: target * itemHeight, animated: false });
    });
  }, [clamp, itemHeight, selectedIndex]);

  const handleScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      commitIndex(indexFromOffset(event.nativeEvent.contentOffset.y));
    },
    [commitIndex, indexFromOffset]
  );

  const handleScrollEndDrag = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const velocity = event.nativeEvent.velocity?.y ?? 0;
      if (Math.abs(velocity) < 0.1) {
        commitIndex(indexFromOffset(event.nativeEvent.contentOffset.y));
      }
    },
    [commitIndex, indexFromOffset]
  );

  const handleItemPress = useCallback(
    (index: number) => {
      const c = clamp(index);
      committedRef.current = c;
      onSelect(c);
      scrollRef.current?.scrollTo({ y: c * itemHeight, animated: true });
    },
    [clamp, itemHeight, onSelect]
  );

  useEffect(() => {
    if (!didInitRef.current) return;
    if (selectedIndex !== committedRef.current) {
      committedRef.current = selectedIndex;
      scrollRef.current?.scrollTo({ y: selectedIndex * itemHeight, animated: true });
    }
  }, [selectedIndex, itemHeight]);

  return (
    <View style={[styles.wheel, { height: itemHeight * visibleCount }]} testID={testID}>
      <View
        style={[styles.wheelCenterBand, { top: pad, height: itemHeight }]}
        pointerEvents="none"
      />
      <ScrollView
        ref={scrollRef}
        testID={testID ? `${testID}-scroll` : undefined}
        showsVerticalScrollIndicator={false}
        snapToInterval={itemHeight}
        decelerationRate="fast"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onLayout={handleLayout}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleScrollEnd}
      >
        <View style={{ paddingTop: pad, paddingBottom: pad }}>
          {items.map((label, index) => (
            <TouchableOpacity
              key={index}
              onPress={() => handleItemPress(index)}
              style={[styles.wheelItem, { height: itemHeight }]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.wheelItemText,
                  index === selectedIndex && styles.wheelItemTextSelected,
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------------------------------------------------------------------
// NumericWheel — a WheelPicker pre-filled with a numeric range (min..max by step).
// ---------------------------------------------------------------------------

export interface NumericWheelProps {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step: number;
  decimals?: number;
  suffix?: string;
  itemHeight?: number;
  visibleCount?: number;
  testID?: string;
}

export function NumericWheel({
  value,
  onChange,
  min,
  max,
  step,
  decimals,
  suffix,
  itemHeight,
  visibleCount,
  testID,
}: NumericWheelProps) {
  const d = decimals ?? decimalPlaces(step);
  const count = Math.floor((max - min) / step) + 1;
  const items = Array.from({ length: count }, (_, i) => {
    const label = (min + i * step).toFixed(d);
    return suffix ? `${label} ${suffix}` : label;
  });
  const selectedIndex = clampValue(Math.round((value - min) / step), 0, count - 1);
  // 大范围（条目多）时用更紧凑的行高，减少滚动距离。
  const resolvedItemHeight = itemHeight ?? (count > 200 ? 36 : 44);

  return (
    <WheelPicker
      items={items}
      selectedIndex={selectedIndex}
      onSelect={index => onChange(stepperRound(min + index * step, step, d))}
      itemHeight={resolvedItemHeight}
      visibleCount={visibleCount}
      testID={testID}
    />
  );
}

// ---------------------------------------------------------------------------
// ValueSheet — 底部小窗：上方数字键盘直接输入，下方滚轮选择，两者同步。
// ---------------------------------------------------------------------------

export interface ValueSheetProps {
  visible: boolean;
  title: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals?: number;
  suffix?: string;
  testID?: string;
  onConfirm: (value: number) => void;
  onClose: () => void;
}

export function ValueSheet({
  visible,
  title,
  value,
  min,
  max,
  step,
  decimals,
  suffix,
  testID,
  onConfirm,
  onClose,
}: ValueSheetProps) {
  const d = decimals ?? decimalPlaces(step);
  const [draft, setDraft] = useState(value);
  const [text, setText] = useState(value.toFixed(d));

  useEffect(() => {
    if (visible) {
      setDraft(value);
      setText(value.toFixed(d));
    }
  }, [visible, value, d]);

  const commit = () => {
    const finalValue = Number.isFinite(draft)
      ? clampValue(stepperRound(draft, step, d), min, max)
      : value;
    onConfirm(finalValue);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={sheetStyles.overlay}>
        <View style={sheetStyles.sheet}>
          <View style={sheetStyles.header}>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Text style={sheetStyles.headerAction}>取消</Text>
            </TouchableOpacity>
            <Text style={sheetStyles.title}>{title}</Text>
            <TouchableOpacity onPress={commit} hitSlop={8}>
              <Text style={[sheetStyles.headerAction, sheetStyles.confirm]}>确定</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={sheetStyles.input}
            keyboardType="numeric"
            value={text}
            onChangeText={next => {
              setText(next);
              const parsed = Number.parseFloat(next);
              if (Number.isFinite(parsed)) {
                setDraft(parsed);
              }
            }}
            placeholder="直接输入数值"
            placeholderTextColor="#94A3B8"
            selectTextOnFocus
          />

          <NumericWheel
            value={draft}
            onChange={next => {
              setDraft(next);
              setText(next.toFixed(d));
            }}
            min={min}
            max={max}
            step={step}
            decimals={d}
            suffix={suffix}
            testID={testID}
          />
        </View>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// ValueField — 可点击的数值框，点击弹出 ValueSheet。
// ---------------------------------------------------------------------------

export interface ValueFieldProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  step: number;
  decimals?: number;
  suffix?: string;
  placeholder?: string;
  testID?: string;
}

export function ValueField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  decimals,
  suffix,
  placeholder = '未填写',
  testID,
}: ValueFieldProps) {
  const [visible, setVisible] = useState(false);
  const d = decimals ?? decimalPlaces(step);
  const display = value > 0 ? `${value.toFixed(d)}${suffix ? ` ${suffix}` : ''}` : placeholder;

  return (
    <View testID={testID}>
      <Text style={valueFieldStyles.label}>{label}</Text>
      <TouchableOpacity style={valueFieldStyles.box} onPress={() => setVisible(true)}>
        <Text style={[valueFieldStyles.value, value <= 0 && valueFieldStyles.placeholder]}>
          {display}
        </Text>
      </TouchableOpacity>
      <ValueSheet
        visible={visible}
        title={label}
        value={value}
        min={min}
        max={max}
        step={step}
        decimals={d}
        suffix={suffix}
        testID={testID ? `${testID}-sheet` : undefined}
        onConfirm={onChange}
        onClose={() => setVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
  },
  stepperButton: {
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepperButtonDisabled: { opacity: 0.4 },
  stepperButtonText: { fontSize: 24, fontWeight: '600', color: '#2563EB', lineHeight: 28 },
  stepperValue: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  stepperValueLg: { fontSize: 26 },
  stepperSuffix: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  wheel: { overflow: 'hidden', borderRadius: 16, backgroundColor: '#F8FAFC' },
  wheelCenterBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: 'rgba(37, 99, 235, 0.08)',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#BFDBFE',
    zIndex: 1,
  },
  wheelItem: { justifyContent: 'center', alignItems: 'center' },
  wheelItemText: { fontSize: 17, color: '#94A3B8' },
  wheelItemTextSelected: { color: '#0F172A', fontWeight: '700' },
});

const valueFieldStyles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 8 },
  box: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  value: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  placeholder: { fontSize: 15, fontWeight: '500', color: '#94A3B8' },
});

const sheetStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  headerAction: { fontSize: 16, fontWeight: '600', color: '#64748B' },
  confirm: { color: '#2563EB' },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 12,
  },
});
