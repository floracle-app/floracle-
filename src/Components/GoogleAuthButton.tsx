import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { alpha, D, F, R, SHADOW } from "./dashTheme";
import {
  exchangeSupabaseAccessToken,
  signInWithGoogleSupabase,
} from "../services/googleAuth";
import { isValidZip } from "../services/googleAuthHelpers";
import { completeUserSession } from "../services/userAccount";
import type { User } from "../types/api";

export default function GoogleAuthButton({
  label = "Continue with Google",
  disabled = false,
  onSuccess,
  onError,
}: {
  label?: string;
  disabled?: boolean;
  onSuccess: (user: User, isNewUser: boolean) => void;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | undefined>(undefined);
  const [zip, setZip] = useState("");
  const [zipError, setZipError] = useState("");

  const handlePress = async () => {
    if (busy || disabled) return;
    onError("");
    setBusy(true);
    try {
      const result = await signInWithGoogleSupabase();
      if (__DEV__) console.log("[googleAuth] button result:", result.status);
      if (result.status === "cancelled") return;
      if (result.status === "error") {
        if (__DEV__) console.warn("[googleAuth] showing error to user:", result.message);
        onError(result.message);
        return;
      }
      if (result.status === "zip_required") {
        setPendingToken(result.accessToken);
        setPendingEmail(result.email);
        setZip("");
        setZipError("");
        return;
      }
      completeUserSession(result.user);
      onSuccess(result.user, result.isNewUser);
    } catch (e) {
      if (__DEV__) console.error("[googleAuth] unexpected error during Google sign-in:", e);
      onError(`Google sign-in failed: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const submitZip = async () => {
    if (!pendingToken) return;
    if (!isValidZip(zip)) {
      setZipError("Enter a valid 5-digit ZIP code.");
      return;
    }
    setZipError("");
    setBusy(true);
    try {
      const res = await exchangeSupabaseAccessToken(pendingToken, zip.trim());
      if (res.status === "error") {
        setZipError(res.message);
        return;
      }
      if (res.status === "success") {
        setPendingToken(null);
        completeUserSession(res.user);
        onSuccess(res.user, res.isNewUser);
      }
    } catch (e) {
      if (__DEV__) console.error("[googleAuth] unexpected error submitting ZIP:", e);
      setZipError(`Something went wrong: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Pressable
        onPress={handlePress}
        disabled={disabled || busy}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          s.btn,
          (disabled || busy) && { opacity: 0.55 },
          pressed && { backgroundColor: D.raised },
        ]}
      >
        {busy ? (
          <ActivityIndicator color={D.ink} />
        ) : (
          <>
            <Ionicons name="logo-google" size={18} color={D.ink} />
            <Text style={s.btnText}>{label}</Text>
          </>
        )}
      </Pressable>

      <Modal
        visible={pendingToken !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingToken(null)}
      >
        {/* The number pad has no Done key on iPhone, so the card moves up above the keyboard
            and tapping outside the field closes the keyboard. */}
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={s.backdrop} onPress={Keyboard.dismiss} accessible={false}>
            <Pressable style={s.card} onPress={Keyboard.dismiss} accessible={false}>
              <Text style={s.modalTitle}>One quick step</Text>
              <Text style={s.modalSub}>
                {pendingEmail ? `Signed in as ${pendingEmail}. ` : ""}
                Enter your 5-digit ZIP code so Floracle can load local weather and climate baselines.
              </Text>
              <TextInput
                style={s.input}
                placeholder="e.g. 10001"
                placeholderTextColor={D.faint}
                keyboardType="number-pad"
                maxLength={5}
                value={zip}
                onChangeText={setZip}
                autoFocus
              />
              {zipError ? <Text style={s.zipErr}>{zipError}</Text> : null}
              <View style={s.row}>
                <Pressable
                  onPress={() => setPendingToken(null)}
                  accessibilityRole="button"
                  style={[s.modalBtn, s.cancelBtn]}
                >
                  <Text style={s.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={submitZip}
                  disabled={busy || !isValidZip(zip)}
                  accessibilityRole="button"
                  style={[s.modalBtn, s.saveBtn, (!isValidZip(zip) || busy) && { opacity: 0.45 }]}
                >
                  <Text style={s.saveText}>Continue</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  btn: {
    height: 52,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: D.line,
    backgroundColor: D.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  btnText: {
    fontFamily: F.s,
    fontSize: 15,
    color: D.ink,
  },
  backdrop: {
    flex: 1,
    backgroundColor: alpha(D.shadow, 0.72),
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: D.card,
    borderRadius: R.card,
    padding: 20,
    gap: 12,
    ...SHADOW,
    borderColor: D.line,
  },
  modalTitle: {
    fontFamily: F.d,
    fontSize: 20,
    color: D.ink,
  },
  modalSub: {
    fontFamily: F.r,
    fontSize: 14,
    lineHeight: 20,
    color: D.sub,
  },
  input: {
    minHeight: 48,
    borderRadius: R.tile,
    borderWidth: 1,
    borderColor: D.line,
    backgroundColor: D.raised,
    paddingHorizontal: 14,
    fontFamily: F.m,
    fontSize: 16,
    color: D.ink,
  },
  zipErr: {
    fontFamily: F.r,
    fontSize: 13,
    color: D.redText,
  },
  row: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  modalBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: R.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: D.line,
  },
  cancelText: {
    fontFamily: F.s,
    fontSize: 15,
    color: D.sub,
  },
  saveBtn: {
    backgroundColor: D.primary,
  },
  saveText: {
    fontFamily: F.d,
    fontSize: 15,
    color: D.onPrimary,
  },
});
