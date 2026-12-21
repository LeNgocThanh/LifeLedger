import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Keyboard, Platform, View, type StyleProp, type ViewStyle } from "react-native";

const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

export function useKeyboardVisible() {
  const [isVisible, setIsVisible] = useState(Keyboard.isVisible());

  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener(showEvent, () => setIsVisible(true)),
      Keyboard.addListener(hideEvent, () => setIsVisible(false)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);

  return isVisible;
}

/**
 * Chừa chỗ cho bàn phím bằng đúng phần bàn phím đang che khung này.
 *
 * Có máy Android tự thu nhỏ màn hình khi mở bàn phím, có máy thì không. `KeyboardAvoidingView` luôn cộng thêm
 * chiều cao bàn phím nên trên máy tự thu nhỏ, nội dung bị đẩy lên hai lần. Đo vị trí thật thì đúng với cả hai loại.
 */
export function KeyboardSafeView({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const keyboardTop = useRef<number | null>(null);
  const [overlap, setOverlap] = useState(0);

  const measure = useCallback(() => {
    const top = keyboardTop.current;
    if (top === null) {
      setOverlap(0);
      return;
    }
    ref.current?.measureInWindow((_x: number, y: number, _width: number, height: number) => {
      setOverlap(Math.max(0, Math.round(y + height - top)));
    });
  }, []);

  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener(showEvent, (event) => {
        keyboardTop.current = event.endCoordinates.screenY;
        measure();
      }),
      Keyboard.addListener(hideEvent, () => {
        keyboardTop.current = null;
        setOverlap(0);
      }),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [measure]);

  // Khi màn hình tự thu nhỏ sau sự kiện bàn phím, khung đổi kích thước và được đo lại tại đây.
  return <View onLayout={measure} ref={ref} style={[style, { paddingBottom: overlap }]}>{children}</View>;
}
