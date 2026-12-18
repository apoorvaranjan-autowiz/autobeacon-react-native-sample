import { useEffect, useState } from 'react';
import {
  Appearance,
  AppState,
  Platform,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Geocoder from 'react-native-geocoding';
import notifee, { AndroidImportance, EventType } from '@notifee/react-native';
import {
  getAPNSToken,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import PushNotificationIOS from '@react-native-community/push-notification-ios';
import {
  getCrashlytics,
  setCrashlyticsCollectionEnabled,
  recordError,
} from '@react-native-firebase/crashlytics';
import {
  getAnalytics,
  setAnalyticsCollectionEnabled,
} from '@react-native-firebase/analytics';

import LoginScreen from './views/screens/LoginScreen';
import {
  AppAlertHost,
  AutoBeacon,
  MainTabNavigator,
  AllNotificationsScreen,
  TripDetailScreen,
  TripMapScreen,
  TripTrendScreen,
  PermissionSettingsScreen,
  AISummaryScreen,
  DrivingTutorialsScreen,
  DrivingAlertsScreen,
} from '@autobeacon/autobeacon-react-native';

import COLORS from './const/colors';
import {
  STORAGE_KEYS,
  authenticateUser,
  clearAuthSession,
  getStoredAuthSession,
  saveAuthSession,
  type TripSummary,
} from './utils/auth';

// Initializing Geocoder with your Google Maps API key
Geocoder.init('AIzaSyAq5vmfRKcAsAKeAVQ2qhQh01dN4LFqlC4');

const Stack = createNativeStackNavigator();

export const navigationRef = createNavigationContainerRef<any>();

const TAB_NOTIFICATION_SCREENS = new Set([
  'HomeScreen',
  'AllTripsScreen',
  'SettingsScreen',
]);

const STACK_NOTIFICATION_SCREENS = new Set([
  'AllNotificationsScreen',
  'TripDetailScreen',
  'TripMapScreen',
  'TripTrendScreen',
  'PermissionSettingsScreen',
  'AISummaryScreen',
  'DrivingTutorialsScreen',
  'DrivingAlertsScreen',
]);

const sendLocalNotification = async (
  screenName: string,
  title?: string,
  subtitle?: string | null
) => {
  const channelId = await notifee.createChannel({
    id: 'default',
    name: 'Default Notifications',
    importance: AndroidImportance.HIGH,
  });

  await notifee.displayNotification({
    title: title ? `${title}test` : 'Hello!',
    body: subtitle ? subtitle : 'Local Notification from react-native app',
    data: {
      screen: screenName,
    },
    android: {
      channelId,
      pressAction: {
        id: 'default',
      },
    },
    ios: {
      foregroundPresentationOptions: {
        banner: true,
        sound: true,
        badge: true,
      },
    },
  });
};

const navigateFromNotificationData = async (data?: {
  [key: string]: string | number | object;
}) => {
  const screen = typeof data?.screen === 'string' ? data.screen : '';
  if (!screen || !navigationRef.isReady()) {
    return;
  }

  const isTabScreen = TAB_NOTIFICATION_SCREENS.has(screen);
  const isStackScreen = STACK_NOTIFICATION_SCREENS.has(screen);
  if (!isTabScreen && !isStackScreen) {
    return;
  }

  const isLoggedIn =
    (await AsyncStorage.getItem(STORAGE_KEYS.IS_LOGGED_IN)) === 'true';
  if (!isLoggedIn) {
    return;
  }

  const params = { ...data };
  delete params.screen;
  if (isTabScreen) {
    navigationRef.navigate('MainTabs', { screen, params });
  } else {
    navigationRef.navigate(screen, params);
  }
};

const App = () => {
  const [isAppReady, setIsAppReady] = useState(false);
  const [initialRoute, setInitialRoute] = useState<'LoginScreen' | 'MainTabs'>(
    'LoginScreen'
  );
  const [initialTripSummary, setInitialTripSummary] =
    useState<TripSummary | null>(null);

  const getFCMToken = async () => {
    try {
      const messagingInstance = getMessaging();
      const token =
        Platform.OS === 'android'
          ? await getToken(messagingInstance)
          : await getAPNSToken(messagingInstance);

      AutoBeacon.logSomething(
        'DEBUG',
        'HomeScreen:getFCMToken',
        `FCM Token: ${token}`
      );
    } catch (error) {
      AutoBeacon.logSomething(
        'ERROR',
        'HomeScreen:getFCMToken',
        `Error getting FCM Token: ${error}`
      );
    }
  };

  const handleNavigationReady = async () => {
    const initialNotification = await notifee.getInitialNotification();
    const data = initialNotification?.notification?.data;
    console.log('data received on tap ', data);
    await navigateFromNotificationData(data);
  };

  useEffect(() => {
    let isMounted = true;
    const unsubscribers: Array<() => void> = [];

    Appearance.setColorScheme('light');
    AutoBeacon.configureTransparentSystemBars(true);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        AutoBeacon.configureTransparentSystemBars(true);
      }
    });
    unsubscribers.push(() => appStateSub.remove());

    const setupAndroidMessaging = async () => {
      const messagingInstance = getMessaging();
      await getFCMToken();

      if (!isMounted) {
        return;
      }

      setBackgroundMessageHandler(messagingInstance, async (remoteMessage) => {
        console.log('Background message handled:', remoteMessage);

        const rawScreen = remoteMessage.data?.screen;
        const screen = typeof rawScreen === 'string' ? rawScreen : '';
        await sendLocalNotification(
          screen,
          remoteMessage.notification?.title ?? '',
          remoteMessage.notification?.body ?? ''
        );
      });

      const unsubscribeOnMessage = onMessage(
        messagingInstance,
        (remoteMessage) => {
          console.log('Foreground message:', remoteMessage);
          const rawScreen = remoteMessage.data?.screen;
          const screen = typeof rawScreen === 'string' ? rawScreen : '';
          sendLocalNotification(
            screen,
            remoteMessage.notification?.title ?? '',
            remoteMessage.notification?.body ?? ''
          );
        }
      );

      const unsubscribeOnOpened = onNotificationOpenedApp(
        messagingInstance,
        (remoteMessage) => {
          console.log(
            'App opened by notification while in foreground:',
            remoteMessage
          );
          if (remoteMessage.data) {
            navigateFromNotificationData(remoteMessage.data);
          }
        }
      );

      unsubscribers.push(unsubscribeOnMessage, unsubscribeOnOpened);

      getInitialNotification(messagingInstance).then((remoteMessage) => {
        console.log(
          'App opened by notification from closed state:',
          remoteMessage
        );
        if (remoteMessage?.data) {
          navigateFromNotificationData(remoteMessage.data);
        }
      });
    };

    const initFirebase = async () => {
      const crashlytics = getCrashlytics();
      await setCrashlyticsCollectionEnabled(crashlytics, true);
      await setAnalyticsCollectionEnabled(getAnalytics(), true);
      const defaultHandler = ErrorUtils.getGlobalHandler();

      ErrorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
        recordError(crashlytics, error);

        if (defaultHandler) {
          defaultHandler(error, isFatal);
        }
      });

      await setupAndroidMessaging();
    };

    const initAPNS = (shouldRequestPermissionsNow: boolean) => {
      PushNotificationIOS.addEventListener('register', (token) => {
        console.log('APNs Device Token:', token);
      });

      PushNotificationIOS.addEventListener('registrationError', (error) => {
        console.error('APNs Registration Error:', error);
      });

      PushNotificationIOS.addEventListener('notification', (notification) => {
        console.log(
          'Received Notification:',
          notification.getMessage(),
          notification.getData()
        );
        notification.finish(PushNotificationIOS.FetchResult.NoData);
        AutoBeacon.handleSilentPushNotification(notification.getData());
        sendLocalNotification(
          '',
          notification.getTitle(),
          notification.getSubtitle()
        );
      });

      if (shouldRequestPermissionsNow) {
        PushNotificationIOS.requestPermissions({
          alert: true,
          badge: true,
          sound: true,
        });
      }

      PushNotificationIOS.getInitialNotification().then((notification) => {
        if (notification) {
          console.log('Opened from quit state:', notification.getData());
          AutoBeacon.handleSilentPushNotification(notification.getData());
        }
      });
    };

    const unsubscribeNotifee = notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.PRESS && detail.notification?.data?.screen) {
        navigateFromNotificationData(detail.notification.data);
      }
    });
    unsubscribers.push(unsubscribeNotifee);

    const refreshReturningUserSession = async (
      name: string,
      identifier: string
    ) => {
      try {
        const authResult = await authenticateUser(name, identifier);
        if (!isMounted) {
          return;
        }

        if (authResult.status === 'success') {
          await saveAuthSession(name, identifier, authResult.tripSummary);
        } else if (authResult.status === 'invalid_credentials') {
          await clearAuthSession();
          if (navigationRef.isReady()) {
            navigationRef.reset({
              index: 0,
              routes: [{ name: 'LoginScreen' }],
            });
          }
        }
      } catch (error) {
        console.warn('Background session refresh failed:', error);
      }
    };

    const initializeApp = async () => {
      let resolvedRoute: 'LoginScreen' | 'MainTabs' = 'LoginScreen';
      let resolvedTripSummary: TripSummary | null = null;
      let returningCredentials: { name: string; identifier: string } | null =
        null;

      try {
        await AutoBeacon.initSDK();
        await AutoBeacon.setAppReleaseMode(false);
        await AutoBeacon.enableSDK();
        await AutoBeacon.setDeviceLocation();
      } catch (error) {
        console.error('Failed to initialize AutoBeacon SDK:', error);
      }

      try {
        const session = await getStoredAuthSession();

        if (session.isLoggedIn && session.name && session.identifier) {
          resolvedRoute = 'MainTabs';
          resolvedTripSummary = session.cachedTripSummary;
          returningCredentials = {
            name: session.name,
            identifier: session.identifier,
          };
        }
      } catch (error) {
        console.error('Failed to restore user session:', error);
        resolvedRoute = 'LoginScreen';
      }

      if (!isMounted) {
        return;
      }

      setInitialTripSummary(resolvedTripSummary);
      setInitialRoute(resolvedRoute);
      setIsAppReady(true);

      if (returningCredentials) {
        refreshReturningUserSession(
          returningCredentials.name,
          returningCredentials.identifier
        );
      }

      if (Platform.OS === 'ios') {
        initAPNS(resolvedRoute === 'LoginScreen');
      } else if (Platform.OS === 'android') {
        await initFirebase();
      }
    };

    initializeApp();

    return () => {
      isMounted = false;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      if (Platform.OS === 'ios') {
        PushNotificationIOS.removeEventListener('register');
        PushNotificationIOS.removeEventListener('registrationError');
        PushNotificationIOS.removeEventListener('notification');
      }
    };
  }, []);

  return (
    <View style={styles.root}>
      {!isAppReady ? (
        <View style={styles.loadingContainer}>
          <StatusBar barStyle="dark-content" />
        </View>
      ) : (
        <NavigationContainer
          ref={navigationRef}
          onReady={handleNavigationReady}
        >
          <StatusBar barStyle="dark-content" />
          <Stack.Navigator
            initialRouteName={initialRoute}
            screenOptions={{
              contentStyle: {
                backgroundColor: COLORS.backgroundLightPrimary,
              },
              headerStyle: {
                backgroundColor: COLORS.primary,
              },
              headerTintColor: COLORS.backgroundLightPrimary,
              headerTitleStyle: {
                fontWeight: 'normal',
              },
            }}
          >
            <Stack.Screen
              name="LoginScreen"
              component={LoginScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="MainTabs"
              component={MainTabNavigator}
              initialParams={
                initialTripSummary
                  ? { tripSummary: initialTripSummary }
                  : undefined
              }
              options={{
                headerShown: false,
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="AllNotificationsScreen"
              component={AllNotificationsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="TripDetailScreen"
              component={TripDetailScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="TripMapScreen"
              component={TripMapScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="TripTrendScreen"
              component={TripTrendScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PermissionSettingsScreen"
              component={PermissionSettingsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="AISummaryScreen"
              component={AISummaryScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="DrivingTutorialsScreen"
              component={DrivingTutorialsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="DrivingAlertsScreen"
              component={DrivingAlertsScreen}
              options={{ headerShown: false }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      )}
      <AppAlertHost />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.backgroundLightPrimary,
  },
});

export default App;