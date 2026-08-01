import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const COLORS = {
  primary: '#3B82F6',
  secondary: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  purple: '#8B5CF6',
  gray: '#6B7280',
  lightGray: '#E5E7EB',
  background: '#F9FAFB',
  white: '#FFFFFF',
  black: '#1F2937',
};

interface HeaderProps {
  title: string;
  color?: string;
  showBack?: boolean;
  rightElement?: React.ReactNode;
}

export function Header({
  title,
  color = COLORS.primary,
  showBack = false,
  rightElement,
}: HeaderProps) {
  const router = useRouter();

  return (
    <View style={[headerStyles.container, { backgroundColor: color }]}>
      {showBack && (
        <TouchableOpacity onPress={() => router.back()} style={headerStyles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      )}
      <Text style={headerStyles.title}>{title}</Text>
      {rightElement && <View style={headerStyles.right}>{rightElement}</View>}
    </View>
  );
}

const headerStyles = StyleSheet.create({
  container: {
    padding: 20,
    paddingTop: 60,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    marginRight: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    flex: 1,
  },
  right: {
    marginLeft: 'auto',
  },
});

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}

export function Card({ children, style, onPress }: CardProps) {
  if (onPress) {
    return (
      <TouchableOpacity style={[cardStyles.card, style]} onPress={onPress} activeOpacity={0.7}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={[cardStyles.card, style]}>{children}</View>;
}

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
});

interface SectionTitleProps {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
}

export function SectionTitle({ children, style }: SectionTitleProps) {
  return <Text style={[sectionTitleStyles.text, style]}>{children}</Text>;
}

const sectionTitleStyles = StyleSheet.create({
  text: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 12,
  },
});

interface InputFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'email-address';
  secureTextEntry?: boolean;
  multiline?: boolean;
  numberOfLines?: number;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
}

export function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  secureTextEntry,
  multiline,
  numberOfLines,
  autoCapitalize,
}: InputFieldProps) {
  return (
    <View style={inputStyles.container}>
      <Text style={inputStyles.label}>{label}</Text>
      <TextInput
        style={[inputStyles.input, multiline ? inputStyles.textArea : inputStyles.singleLineInput]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        multiline={multiline}
        numberOfLines={numberOfLines}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
      />
    </View>
  );
}

const inputStyles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 52,
    borderRadius: 12,
    fontSize: 16,
    lineHeight: 20,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  singleLineInput: {
    textAlignVertical: 'center',
  },
  textArea: {
    minHeight: 100,
    paddingTop: 14,
    textAlignVertical: 'top',
  },
});

interface LoadingIndicatorProps {
  color?: string;
  size?: 'small' | 'large';
}

export function LoadingIndicator({
  color = COLORS.primary,
  size = 'large',
}: LoadingIndicatorProps) {
  return (
    <View style={loadingStyles.container}>
      <ActivityIndicator size={size} color={color} />
    </View>
  );
}

const loadingStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
  },
});

interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, message, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={emptyStyles.container}>
      <Ionicons name={icon} size={64} color="#D1D5DB" />
      <Text style={emptyStyles.message}>{message}</Text>
      {actionLabel && onAction && (
        <TouchableOpacity style={emptyStyles.actionButton} onPress={onAction}>
          <Text style={emptyStyles.actionText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const emptyStyles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    padding: 40,
    borderRadius: 12,
    alignItems: 'center',
  },
  message: {
    fontSize: 16,
    color: '#9CA3AF',
    marginTop: 12,
    textAlign: 'center',
  },
  actionButton: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#3B82F6',
    borderRadius: 8,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});

interface ProgressBarProps {
  progress: number;
  color?: string;
  height?: number;
}

export function ProgressBar({ progress, color = COLORS.primary, height = 8 }: ProgressBarProps) {
  const clampedProgress = Math.min(Math.max(progress, 0), 100);
  return (
    <View style={[progressStyles.track, { height }]}>
      <View
        style={[
          progressStyles.fill,
          { width: `${clampedProgress}%`, backgroundColor: color, height },
        ]}
      />
    </View>
  );
}

const progressStyles = StyleSheet.create({
  track: {
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    borderRadius: 4,
  },
});

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'outline';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
}: ButtonProps) {
  const bgColors: Record<string, string> = {
    primary: COLORS.primary,
    secondary: COLORS.secondary,
    danger: COLORS.danger,
    outline: 'transparent',
  };
  const textColors: Record<string, string> = {
    primary: '#FFFFFF',
    secondary: '#FFFFFF',
    danger: '#FFFFFF',
    outline: COLORS.primary,
  };

  return (
    <TouchableOpacity
      style={[
        buttonStyles.base,
        { backgroundColor: disabled ? '#9CA3AF' : bgColors[variant] },
        variant === 'outline' && buttonStyles.outline,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.7}
    >
      {icon && !loading && (
        <Ionicons name={icon} size={20} color={textColors[variant]} style={{ marginRight: 8 }} />
      )}
      {loading ? (
        <ActivityIndicator size="small" color={textColors[variant]} />
      ) : (
        <Text style={[buttonStyles.text, { color: textColors[variant] }]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const buttonStyles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
  },
  outline: {
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
  },
});

interface StatCardProps {
  value: string | number;
  label: string;
  color?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}

export function StatCard({ value, label, color = COLORS.primary, icon }: StatCardProps) {
  return (
    <View style={statStyles.card}>
      {icon && <Ionicons name={icon} size={24} color={color} style={{ marginBottom: 8 }} />}
      <Text style={[statStyles.value, { color }]}>{value}</Text>
      <Text style={statStyles.label}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    width: '48%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 12,
  },
  value: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  label: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 4,
  },
});

interface OptionSelectorProps {
  options: { label: string; value: string }[];
  selected: string;
  onSelect: (value: string) => void;
  multiSelect?: boolean;
}

export function OptionSelector({ options, selected, onSelect }: OptionSelectorProps) {
  return (
    <View style={optionStyles.row}>
      {options.map(opt => (
        <TouchableOpacity
          key={opt.value}
          style={[optionStyles.option, selected === opt.value && optionStyles.selected]}
          onPress={() => onSelect(opt.value)}
        >
          <Text style={[optionStyles.text, selected === opt.value && optionStyles.textSelected]}>
            {opt.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const optionStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  selected: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  text: {
    fontSize: 14,
    color: '#374151',
  },
  textSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

interface ListItemProps {
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  title: string;
  subtitle?: string;
  right?: string | React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
}

export function ListItem({
  icon,
  iconColor = COLORS.primary,
  title,
  subtitle,
  right,
  onPress,
  onLongPress,
}: ListItemProps) {
  const Wrapper = onPress || onLongPress ? TouchableOpacity : View;

  return (
    <Wrapper
      style={listItemStyles.container}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.7}
    >
      {icon && (
        <View style={[listItemStyles.iconBg, { backgroundColor: iconColor + '20' }]}>
          <Ionicons name={icon} size={20} color={iconColor} />
        </View>
      )}
      <View style={listItemStyles.info}>
        <Text style={listItemStyles.title}>{title}</Text>
        {subtitle && <Text style={listItemStyles.subtitle}>{subtitle}</Text>}
      </View>
      {typeof right === 'string' ? <Text style={listItemStyles.rightText}>{right}</Text> : right}
      {(onPress || onLongPress) && (
        <Ionicons name="chevron-forward" size={20} color="#9CA3AF" style={{ marginLeft: 8 }} />
      )}
    </Wrapper>
  );
}

const listItemStyles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  iconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  info: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F2937',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 2,
  },
  rightText: {
    fontSize: 14,
    color: '#6B7280',
  },
});
