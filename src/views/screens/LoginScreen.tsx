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

type InputField = 'name' | 'identifier';

const LoginScreen = ({ navigation }: any) => {
  const isMountedRef = useRef(true);
  const identifierInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState<InputField | null>(null);
  const [inputs, setInputs] = useState({ name: '', identifier: '' });
  const [errors, setErrors] = useState<{
    name?: string | null;
    identifier?: string | null;
  }>({});

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleOnChange = (text: string, field: InputField) => {
    setInputs((prevState) => ({ ...prevState, [field]: text }));
    if (errors[field]) {
      setErrors((prevState) => ({ ...prevState, [field]: null }));
    }
  };

  const handleError = (errorMessage: string | null, field: InputField) => {
    setErrors((prevState) => ({ ...prevState, [field]: errorMessage }));
  };

  const validate = () => {
    if (loading) {
      return;
    }

    Keyboard.dismiss();

    const trimmedName = inputs.name.trim();
    const trimmedIdentifier = inputs.identifier.trim();
    let valid = true;

    if (!trimmedName) {
      handleError('Please enter your name', 'name');
      valid = false;
    }

    if (!trimmedIdentifier) {
      handleError('Please enter your unique identifier', 'identifier');
      valid = false;
    }

    if (valid) {
      signIn(trimmedName, trimmedIdentifier);
    }
  };

  const signIn = async (name: string, identifier: string) => {
    setLoading(true);

    try {
      const authResult = await authenticateUser(name, identifier);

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

      await saveAuthSession(name, identifier, authResult.tripSummary);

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

  const getInputBorderColor = (field: InputField) => {
    if (errors[field]) {
      return COLORS.error;
    }
    if (focusedField === field) {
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
                style={[
                  styles.input,
                  { borderColor: getInputBorderColor('name') },
                ]}
                value={inputs.name}
                placeholder="Name*"
                placeholderTextColor={COLORS.textDarkSecondary}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="next"
                cursorColor={COLORS.primary}
                submitBehavior="submit"
                editable={!loading}
                onChangeText={(text) => handleOnChange(text, 'name')}
                onFocus={() => {
                  setFocusedField('name');
                  handleError(null, 'name');
                }}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={() => identifierInputRef.current?.focus()}
              />
              {errors.name ? (
                <Text style={styles.errorText}>{errors.name}</Text>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <TextInput
                ref={identifierInputRef}
                style={[
                  styles.input,
                  { borderColor: getInputBorderColor('identifier') },
                ]}
                value={inputs.identifier}
                placeholder="Unique Identifier*"
                placeholderTextColor={COLORS.textDarkSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                cursorColor={COLORS.primary}
                returnKeyType="done"
                editable={!loading}
                onChangeText={(text) => handleOnChange(text, 'identifier')}
                onFocus={() => {
                  setFocusedField('identifier');
                  handleError(null, 'identifier');
                }}
                onBlur={() => setFocusedField(null)}
                onSubmitEditing={validate}
              />
              {errors.identifier ? (
                <Text style={styles.errorText}>{errors.identifier}</Text>
              ) : null}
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