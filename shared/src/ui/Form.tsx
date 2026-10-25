import React, { useRef, useState } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Colors } from '../theme/colors';
import { Radius } from '../theme/spacing';
import { font } from '../theme/typography';
import { Icon, IconName } from './icons/Icon';

/* ---------------- Field (label + hint + error wrapper) ---------------- */

export interface FieldProps {
  label?: string;
  /** Muted helper line under the control. */
  hint?: string;
  /** Error message; shown in rose with an alert icon. */
  error?: string | null;
  /** Small muted text after the label ("optional"). */
  labelHint?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const Field: React.FC<FieldProps> = ({ label, hint, error, labelHint, children, style }) => (
  <View style={[styles.field, style]}>
    {label ? (
      <Text style={styles.label}>
        {label}
        {labelHint ? <Text style={styles.labelHint}>  {labelHint}</Text> : null}
      </Text>
    ) : null}
    {children}
    {error ? (
      <View style={styles.errRow} accessibilityLiveRegion="polite">
        <Icon name="alert" size={14} color={Colors.roseInk} />
        <Text style={styles.errText}>{error}</Text>
      </View>
    ) : hint ? (
      <Text style={styles.hint}>{hint}</Text>
    ) : null}
  </View>
);

/* ---------------- Input ---------------- */

export interface InputProps extends TextInputProps {
  label?: string;
  hint?: string;
  /** String shows a message; `true` only colours the border. */
  error?: string | boolean | null;
  /** Fixed prefix box, e.g. "+91" or "₹". */
  prefix?: string;
  leftIcon?: IconName;
  /** Trailing element (clear button, unit). */
  right?: React.ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
}

export const Input: React.FC<InputProps> = ({
  label,
  hint,
  error,
  prefix,
  leftIcon,
  right,
  containerStyle,
  style,
  secureTextEntry,
  multiline,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secureTextEntry);
  const hasErr = !!error;

  const box = (
    <View style={styles.inputRow}>
      {prefix ? (
        <View style={[styles.prefix, hasErr && { borderColor: Colors.roseInk }]}>
          <Text style={styles.prefixText}>{prefix}</Text>
        </View>
      ) : null}
      <View
        style={[
          styles.inputBox,
          prefix ? styles.inputBoxPrefixed : null,
          multiline && styles.multiline,
          focused && styles.focused,
          hasErr && styles.err,
        ]}
      >
        {leftIcon ? <Icon name={leftIcon} size={20} color={Colors.muted} /> : null}
        <TextInput
          {...rest}
          multiline={multiline}
          secureTextEntry={hidden}
          placeholderTextColor={Colors.radioBorder}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={[styles.input, multiline && styles.inputMultiline, style]}
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={8}
          >
            <Icon name="eye" size={20} color={Colors.muted} />
          </Pressable>
        ) : null}
        {right}
      </View>
    </View>
  );

  if (!label && !hint && typeof error !== 'string') {
    return containerStyle ? <View style={containerStyle}>{box}</View> : box;
  }
  return (
    <Field label={label} hint={hint} error={typeof error === 'string' ? error : null} style={containerStyle}>
      {box}
    </Field>
  );
};

/** Indian mobile number input with the +91 prefix. `value` holds the 10 digits only. */
export const PhoneInput: React.FC<Omit<InputProps, 'prefix' | 'keyboardType'>> = (props) => (
  <Input prefix="+91" keyboardType="number-pad" maxLength={10} autoComplete="tel" textContentType="telephoneNumber" {...props} />
);

/* ---------------- OTPInput (6 boxes) ---------------- */

export interface OTPInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  /** 60px boxes (artist app). */
  big?: boolean;
  error?: boolean;
  autoFocus?: boolean;
  onComplete?: (value: string) => void;
  style?: StyleProp<ViewStyle>;
}

export const OTPInput: React.FC<OTPInputProps> = ({ value, onChange, length = 6, big, error, autoFocus, onComplete, style }) => {
  const ref = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const digits = value.split('');
  const cur = Math.min(value.length, length - 1);

  return (
    <Pressable onPress={() => ref.current?.focus()} style={[styles.otp, style]} accessibilityLabel="One-time password">
      {Array.from({ length }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.otpBox,
            { height: big ? 60 : 52 },
            focused && i === cur && styles.otpCur,
            error && { borderColor: Colors.roseInk, backgroundColor: Colors.errorBg },
          ]}
        >
          <Text style={styles.otpDigit}>{digits[i] ?? ''}</Text>
        </View>
      ))}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => {
          const clean = t.replace(/\D/g, '').slice(0, length);
          onChange(clean);
          if (clean.length === length) onComplete?.(clean);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        autoFocus={autoFocus}
        caretHidden
        style={styles.otpHidden}
      />
    </Pressable>
  );
};

/* ---------------- CheckRow (checkbox / radio row, 56px) ---------------- */

export interface CheckRowProps {
  label: string;
  sublabel?: string;
  checked: boolean;
  onToggle: () => void;
  /** Radio look (terracotta) instead of checkbox (forest). */
  radio?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const CheckRow: React.FC<CheckRowProps> = ({ label, sublabel, checked, onToggle, radio, disabled, style }) => {
  const accent = radio ? Colors.terracotta : Colors.forest;
  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked, disabled }}
      style={[
        styles.ck,
        checked && (radio
          ? { borderColor: Colors.terracotta, backgroundColor: Colors.terracottaTint }
          : { borderColor: Colors.forest, backgroundColor: Colors.forestTint }),
        disabled && { opacity: 0.6 },
        style,
      ]}
    >
      {radio ? (
        <View style={[styles.radio, checked && { borderColor: accent, borderWidth: 7 }]} />
      ) : (
        <View style={[styles.box, checked && { backgroundColor: accent, borderColor: accent }]}>
          {checked ? <Icon name="check" size={18} color={Colors.white} strokeWidth={3} /> : null}
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.ckLabel}>{label}</Text>
        {sublabel ? <Text style={styles.ckSub}>{sublabel}</Text> : null}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  field: { gap: 6, marginBottom: 12 },
  label: { ...font('sans', 600), fontSize: 14.5, lineHeight: 20, color: Colors.maroon },
  labelHint: { ...font('sans', 400), fontSize: 13.5, color: Colors.muted },
  hint: { ...font('sans', 400), fontSize: 13, lineHeight: 18, color: Colors.muted },
  errRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  errText: { ...font('sans', 500), fontSize: 13, lineHeight: 18, color: Colors.roseInk, flex: 1 },
  inputRow: { flexDirection: 'row', alignItems: 'stretch' },
  prefix: {
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: Colors.creamDeep,
    borderWidth: 1.5,
    borderRightWidth: 0,
    borderColor: Colors.inputBorder,
    borderTopLeftRadius: Radius.md,
    borderBottomLeftRadius: Radius.md,
  },
  prefixText: { ...font('sans', 600), fontSize: 16, color: Colors.maroon },
  inputBox: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: Colors.inputBorder,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 14,
  },
  inputBoxPrefixed: { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 },
  multiline: { minHeight: 88, alignItems: 'flex-start', paddingVertical: 10 },
  focused: { borderColor: Colors.focus },
  err: { borderColor: Colors.roseInk, backgroundColor: Colors.errorBg },
  input: { ...font('sans', 500), flex: 1, fontSize: 16, color: Colors.ink, paddingVertical: 10 },
  inputMultiline: { textAlignVertical: 'top', lineHeight: 23, paddingVertical: 0 },
  otp: { flexDirection: 'row', gap: 8 },
  otpBox: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1.5,
    borderColor: Colors.inputBorder,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpCur: { borderWidth: 2.5, borderColor: Colors.focus },
  otpDigit: { ...font('serif', 600), fontSize: 22, color: Colors.maroon },
  otpHidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  ck: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: Colors.line,
    backgroundColor: Colors.paper,
    borderRadius: Radius.md,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.radioBorder,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: Colors.radioBorder, backgroundColor: Colors.white },
  ckLabel: { ...font('sans', 500), fontSize: 15.5, lineHeight: 21, color: Colors.ink },
  ckSub: { ...font('sans', 400), fontSize: 13, lineHeight: 18, color: Colors.muted },
});
