import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppAlert } from '@autobeacon/autobeacon-react-native';

import COLORS from '../../const/colors';
import BrandDesciptionImg from '../../assets/img_brand_description.svg';
import { authenticateUser, saveAuthSession } from '../../utils/auth';

const LoginScreen = ({ navigation }: any) => {
  const isMountedRef = useRef(true);

  const [loading, setLoading] = useState(false);
  const [isIdentifierFocused, setIsIdentifierFocused] = useState(false);
  const [identifier, setIdentifier] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleIdentifierChange = (text: string) => {
    setIdentifier(text);
    if (error) {
      setError(null);
    }
  };

  const validate = () => {
    if (loading) {
      return;
    }

    Keyboard.dismiss();

    const trimmedIdentifier = identifier.trim();

    if (!trimmedIdentifier) {
      setError('Please enter your unique identifier');
      return;
    }

    signIn(trimmedIdentifier);
  };

  const signIn = async (trimmedIdentifier: string) => {
    setLoading(true);

    try {
      const authResult = await authenticateUser(trimmedIdentifier);

      if (!isMountedRef.current) {
        return;
      }

      if (authResult.status === 'invalid_credentials') {
        setLoading(false);
        AppAlert.alert(
          'Registration Failed',
          "Credentials Don't Match. Please try again with correct credentials."
        );
        return;
      }

      if (authResult.status === 'error') {
        setLoading(false);
        AppAlert.alert(
          'ERROR!',
          'Some error occurred while signing in. Please try again.'
        );
        return;
      }

      await saveAuthSession(trimmedIdentifier, authResult.tripSummary);

      if (!isMountedRef.current) {
        return;
      }

      setLoading(false);

      navigation.reset({
        index: 0,
        routes: [
          {
            name: 'MainTabs',
            params: { tripSummary: authResult.tripSummary },
          },
        ],
      });
    } catch {
      if (!isMountedRef.current) {
        return;
      }

      setLoading(false);
      AppAlert.alert('ERROR!', 'Failed to save user data. Please try again.');
    }
  };

  const getInputBorderColor = () => {
    if (error) {
      return COLORS.error;
    }
    if (isIdentifierFocused) {
      return COLORS.accent;
    }
    return COLORS.textDarkSecondary;
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flexContainer}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Horizontal Brand Lockup */}
          <View style={styles.imageContainer}>
            <BrandDesciptionImg
              width="100%"
              height={54}
              preserveAspectRatio="xMidYMid meet"
            />
          </View>

          {/* Centered Heading */}
          <Text style={styles.welcomeTitle}>Welcome Back!</Text>

          {/* Form */}
          <View style={styles.formContainer}>
            <View style={styles.fieldGroup}>
              <TextInput
                style={[styles.input, { borderColor: getInputBorderColor() }]}
                value={identifier}
                placeholder="Unique Identifier*"
                placeholderTextColor={COLORS.textDarkSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                cursorColor={COLORS.primary}
                returnKeyType="done"
                editable={!loading}
                onChangeText={handleIdentifierChange}
                onFocus={() => {
                  setIsIdentifierFocused(true);
                  setError(null);
                }}
                onBlur={() => setIsIdentifierFocused(false)}
                onSubmitEditing={validate}
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={validate}
              disabled={loading}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Login"
            >
              <Text style={styles.buttonText}>LOGIN</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {loading ? (
        <View style={styles.loaderOverlay}>
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={COLORS.accent} />
            <Text style={styles.loaderText}>
              Please wait... This may take a moment!
            </Text>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.backgroundLightPrimary,
  },
  flexContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingTop: 48,
    paddingBottom: 24,
  },
  imageContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textDarkPrimary,
    textAlign: 'center',
    marginBottom: 32,
  },
  formContainer: {
    width: '100%',
  },
  fieldGroup: {
    marginBottom: 12,
  },
  input: {
    width: '100%',
    height: 56,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 14,
    color: COLORS.textDarkPrimary,
    backgroundColor: COLORS.backgroundLightPrimary,
  },
  errorText: {
    marginTop: 4,
    marginLeft: 2,
    fontSize: 12,
    color: COLORS.error,
  },
  button: {
    width: '100%',
    height: 56,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
    color: COLORS.textLightPrimary,
  },
  loaderOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.darkOverlay,
  },
  loader: {
    marginHorizontal: 24,
    paddingHorizontal: 24,
    paddingVertical: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.backgroundLightPrimary,
    borderRadius: 8,
  },
  loaderText: {
    marginTop: 16,
    color: COLORS.textDarkPrimary,
  },
});

export default LoginScreen;