import {
  Platform,
  Text as RNText,
  TextProps as RNTextProps,
} from "react-native";

export type TextProps = RNTextProps;

const systemFontFamily = Platform.select({
  ios: "Satoshi",
  web: "Satoshi, -apple-system, BlinkMacSystemFont, SF Pro Text, Segoe UI, sans-serif",
  default: "Satoshi",
});

export default function Text(props: TextProps) {
  return (
    <RNText
      {...props}
      allowFontScaling={false}
      style={[systemFontFamily ? { fontFamily: systemFontFamily } : null, props.style]}
    />
  );
}
