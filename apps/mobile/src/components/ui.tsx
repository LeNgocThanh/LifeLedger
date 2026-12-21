import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ComponentProps, type ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors, controlHeight, radius, spacing } from "../theme";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** Đầu trang của các màn hình chính; tự chừa chỗ cho thanh trạng thái. */
export function ScreenHeader({ title, eyebrow, action }: { title: string; eyebrow?: string; action?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screenHeader, { paddingTop: insets.top + 12 }]}>
      <View style={styles.flex}>
        {eyebrow ? <Text numberOfLines={1} style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text numberOfLines={1} style={styles.screenTitle}>{title}</Text>
      </View>
      {action}
    </View>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = "primary",
  compact = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: "primary" | "secondary" | "danger";
  compact?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const color = variant === "primary" ? "#ffffff" : variant === "danger" ? colors.danger : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={compact ? 4 : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        variant === "primary" ? styles.buttonPrimary : variant === "danger" ? styles.buttonDanger : styles.buttonSecondary,
        (pressed || disabled) && styles.dimmed,
        style,
      ]}
    >
      {icon ? <Ionicons color={color} name={icon} size={compact ? 18 : 20} /> : null}
      <Text numberOfLines={1} style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function TextAction({ label, onPress, danger = false }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={10} onPress={onPress} style={({ pressed }) => pressed && styles.dimmed}>
      <Text style={[styles.textAction, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Section({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card>
      {title ? (
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, styles.flex]}>{title}</Text>
          {action}
        </View>
      ) : null}
      {children}
    </Card>
  );
}

export function Field({ label, multiline, style, ...props }: { label: string } & ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        multiline={multiline}
        placeholderTextColor={colors.placeholder}
        style={[styles.input, multiline && styles.textarea, style]}
        {...props}
      />
    </View>
  );
}

/** Hai ô nhập trên cùng một hàng, rộng bằng nhau. */
export function FieldRow({ children }: { children: ReactNode[] }) {
  return <View style={styles.fieldRow}>{children.map((child, index) => <View key={index} style={styles.flex}>{child}</View>)}</View>;
}

/** Hàng nút chọn nhanh, bấm một lần là chọn; bấm lại nút đang chọn thì bỏ chọn nếu cho phép. */
export function ChoiceChips({ label, options, value, onChange, allowClear = false }: {
  label?: string;
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  allowClear?: boolean;
}) {
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.chips}>
        {options.map((option) => {
          const isSelected = option === value;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              key={option}
              onPress={() => onChange(isSelected && allowClear ? "" : option)}
              style={({ pressed }) => [styles.chip, isSelected && styles.chipSelected, pressed && styles.dimmed]}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export type SelectOption = { label: string; value: string };

export function toSelectOptions(values: readonly string[]): SelectOption[] {
  return values.map((value) => ({ label: value, value }));
}

/** Ô chọn cùng kích thước với ô nhập; danh sách mở từ cạnh dưới màn hình, giống nhau trên Android và iOS. */
export function SelectField({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [isOpen, setIsOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityLabel={`${label}: ${selected?.label ?? "chưa chọn"}`}
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => setIsOpen(true)}
        style={[styles.input, styles.select, disabled && styles.selectDisabled]}
      >
        <Text numberOfLines={1} style={[styles.selectText, styles.flex]}>{selected?.label ?? "Chưa chọn"}</Text>
        <Ionicons color={colors.muted} name="chevron-down" size={18} />
      </Pressable>
      <Modal animationType="slide" navigationBarTranslucent onRequestClose={() => setIsOpen(false)} statusBarTranslucent transparent visible={isOpen}>
        <View style={styles.sheetPage}>
          <Pressable accessibilityLabel="Đóng" onPress={() => setIsOpen(false)} style={StyleSheet.absoluteFill} />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.sectionTitle, styles.flex]}>{label}</Text>
              <TextAction label="Đóng" onPress={() => setIsOpen(false)} />
            </View>
            <FlatList
              data={options}
              keyExtractor={(option) => option.value}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: item.value === value }}
                  onPress={() => { onChange(item.value); setIsOpen(false); }}
                  style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.canvas }]}
                >
                  <Text style={[styles.optionText, styles.flex, item.value === value && styles.optionTextSelected]}>{item.label}</Text>
                  {item.value === value ? <Ionicons color={colors.brand} name="checkmark" size={20} /> : null}
                </Pressable>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

export function SearchBar({ value, onChangeText, onSubmit, onClear, placeholder }: { value: string; onChangeText: (value: string) => void; onSubmit: () => void; onClear: () => void; placeholder: string }) {
  return (
    <View style={[styles.input, styles.search]}>
      <Ionicons color={colors.muted} name="search" size={18} />
      <TextInput
        accessibilityLabel="Tìm kiếm"
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        returnKeyType="search"
        style={styles.searchInput}
        value={value}
      />
      {value ? (
        <Pressable accessibilityLabel="Xóa tìm kiếm" accessibilityRole="button" hitSlop={10} onPress={onClear}>
          <Ionicons color={colors.muted} name="close-circle" size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Badge({ label, tone = "brand" }: { label: string; tone?: "brand" | "warning" }) {
  return (
    <View style={[styles.badge, tone === "warning" && { backgroundColor: colors.warningSoft }]}>
      <Text numberOfLines={1} style={[styles.badgeText, tone === "warning" && { color: colors.warning }]}>{label}</Text>
    </View>
  );
}

export function AssetStatusBadge({ status }: { status: string }) {
  return <Badge label={status} tone={status.includes("bảo trì") ? "warning" : "brand"} />;
}

export function ErrorMessage({ message }: { message: string }) {
  return message ? <Text accessibilityRole="alert" style={styles.error}>{message}</Text> : null;
}

export function EmptyNote({ children }: { children: string }) {
  return <Text style={styles.empty}>{children}</Text>;
}

export function LoadingScreen({ error }: { error?: string }) {
  return (
    <View style={styles.center}>
      {error ? <ErrorMessage message={error} /> : <ActivityIndicator color={colors.brand} size="large" />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.page, backgroundColor: colors.canvas },
  dimmed: { opacity: 0.6 },
  screenHeader: { flexDirection: "row", alignItems: "flex-end", gap: spacing.gap, paddingHorizontal: spacing.page, paddingBottom: 12, backgroundColor: colors.canvas },
  eyebrow: { color: colors.muted, fontSize: 13 },
  screenTitle: { marginTop: 2, color: colors.ink, fontSize: 26, fontWeight: "700" },
  button: { minHeight: controlHeight, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 16, borderWidth: 1, borderRadius: radius.control },
  buttonCompact: { minHeight: 40, gap: 4, paddingHorizontal: 12 },
  buttonPrimary: { borderColor: colors.brand, backgroundColor: colors.brand },
  buttonSecondary: { borderColor: colors.input, backgroundColor: colors.surface },
  buttonDanger: { borderColor: colors.danger, backgroundColor: colors.surface },
  buttonText: { flexShrink: 1, fontSize: 15, fontWeight: "600" },
  textAction: { color: colors.brand, fontSize: 14, fontWeight: "600" },
  card: { padding: spacing.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.surface },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.gap, marginBottom: 12 },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  field: { marginBottom: 14 },
  fieldRow: { flexDirection: "row", gap: spacing.gap },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 38, justifyContent: "center", paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 999, backgroundColor: colors.surface },
  chipSelected: { borderColor: colors.brand, backgroundColor: colors.brandSoft },
  chipText: { color: colors.ink, fontSize: 14 },
  chipTextSelected: { color: colors.brand, fontWeight: "600" },
  label: { marginBottom: 6, color: colors.ink, fontSize: 14, fontWeight: "500" },
  input: { minHeight: controlHeight, paddingHorizontal: 12, color: colors.ink, fontSize: 15, borderWidth: 1, borderColor: colors.input, borderRadius: radius.control, backgroundColor: colors.surface },
  textarea: { minHeight: 88, paddingTop: 12, paddingBottom: 12, textAlignVertical: "top" },
  select: { flexDirection: "row", alignItems: "center", gap: 8 },
  selectDisabled: { backgroundColor: colors.canvas },
  selectText: { color: colors.ink, fontSize: 15 },
  search: { flexDirection: "row", alignItems: "center", gap: 8 },
  searchInput: { flex: 1, height: controlHeight - 2, padding: 0, color: colors.ink, fontSize: 15 },
  sheetPage: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(18, 30, 25, 0.45)" },
  sheet: { maxHeight: "75%", borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: colors.surface },
  sheetHeader: { flexDirection: "row", alignItems: "center", gap: spacing.gap, padding: spacing.page, borderBottomWidth: 1, borderBottomColor: colors.line },
  option: { minHeight: controlHeight, flexDirection: "row", alignItems: "center", gap: spacing.gap, paddingHorizontal: spacing.page, paddingVertical: 10 },
  optionText: { color: colors.ink, fontSize: 15 },
  optionTextSelected: { color: colors.brand, fontWeight: "600" },
  badge: { alignSelf: "flex-start", maxWidth: "100%", paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: colors.brandSoft },
  badgeText: { color: colors.brand, fontSize: 12, fontWeight: "600" },
  error: { padding: 12, color: colors.danger, fontSize: 14, borderRadius: radius.control, backgroundColor: colors.dangerSoft, overflow: "hidden" },
  empty: { paddingVertical: 24, color: colors.muted, fontSize: 14, textAlign: "center" },
});
