import { useEffect, useState } from 'react';
import {
  PermissionsAndroid,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { requestNotifications } from 'react-native-permissions';
import Geocoder from 'react-native-geocoding';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import notifee, { AndroidImportance, EventType } from '@notifee/react-native';
import messaging from '@react-native-firebase/messaging';
import PushNotificationIOS from '@react-native-community/push-notification-ios';
import {
  getCrashlytics,
  setCrashlyticsCollectionEnabled,
  recordError,
} from '@react-native-firebase/crashlytics';

import SplashScreen from './views/screens/SplashScreen';
import LoginScreen from './views/screens/LoginScreen';
import TripSummaryScreen from './views/screens/TripSummaryScreen';
import {
  AutoBeacon,
  HomeScreen,
  AllTripsScreen,
  TripDetailScreen,
  TripMapScreen,
  TripTrendScreen,
  SettingsScreen,
  PermissionSettingsScreen,
  AISummaryScreen,
  DrivingTutorialsScreen,
  DrivingAlertsScreen,
} from '@autobeacon/autobeacon-react-native';

import COLORS from './const/colors';

// Initializing Geocoder with your Google Maps API key
Geocoder.init('AIzaSyAq5vmfRKcAsAKeAVQ2qhQh01dN4LFqlC4');

const Stack = createNativeStackNavigator();

export const navigationRef = createNavigationContainerRef<any>();

const requestNotificationPermissionForIos = async () => {
  await requestNotifications(['alert', 'sound', 'badge']);
};

const sendLocalNotification = async (
  screenName: string,
  title?: string,
  subtitle?: string | null
) => {
  // 1. Request permission (prompts on iOS & Android 13+)
  await notifee.requestPermission();

  // 2. Create channel (required on Android, no-op on iOS)
  const channelId = await notifee.createChannel({
    id: 'default',
    name: 'Default Notifications',
    importance: AndroidImportance.HIGH,
  });

  // 3. Display notification on both Android and iOS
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

const navigateFromNotificationData = (data?: {
  [key: string]: string | number | object;
}) => {
  if (data?.screen && navigationRef.isReady()) {
    const { screen, ...params } = data;
    navigationRef.navigate(screen as string, params);
  }
};

const SettingsHeaderButton = ({ onPress }: { onPress: () => void }) => (
  <TouchableOpacity onPress={onPress}>
    <Icon name="cog" size={24} color={COLORS.white} />
  </TouchableOpacity>
);

const getHomeScreenOptions = ({ navigation }: { navigation: any }) => ({
  title: 'AutoBeacon SDK',
  headerRight: () => (
    <SettingsHeaderButton
      onPress={() => navigation.navigate('SettingsScreen')}
    />
  ),
});

const App = () => {
  const [isSdkReady, setIsSdkReady] = useState(false);

  const getFCMToken = async () => {
    try {
      const token =
        Platform.OS === 'android'
          ? await messaging().getToken()
          : await messaging().getAPNSToken();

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
    // Handle notification tap when app was completely closed (killed)
    const initialNotification = await notifee.getInitialNotification();
    const data = initialNotification?.notification?.data;
    console.log('data received on tap ', data);
    navigateFromNotificationData(data);
  };

  useEffect(() => {
    let isMounted = true;
    const unsubscribers: Array<() => void> = [];

    const requestUserPermissions = async () => {
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled || !isMounted) {
        return;
      }

      AutoBeacon.logSomething(
        'DEBUG',
        'HomeScreen:requestUserPermissions',
        `Authorization status: ${authStatus}`
      );

      await getFCMToken();

      if (Platform.OS === 'android') {
        messaging().setBackgroundMessageHandler(async (remoteMessage) => {
          console.log('Background message handled:', remoteMessage);

          const rawScreen = remoteMessage.data?.screen;
          const screen = typeof rawScreen === 'string' ? rawScreen : '';
          await sendLocalNotification(
            screen,
            remoteMessage.notification?.title ?? '',
            remoteMessage.notification?.body ?? ''
          );
        });

        const unsubscribeOnMessage = messaging().onMessage((remoteMessage) => {
          console.log('Foreground message:', remoteMessage);
          const rawScreen = remoteMessage.data?.screen;
          const screen = typeof rawScreen === 'string' ? rawScreen : '';
          sendLocalNotification(
            screen,
            remoteMessage.notification?.title ?? '',
            remoteMessage.notification?.body ?? ''
          );
        });

        const unsubscribeOnOpened = messaging().onNotificationOpenedApp(
          (remoteMessage) => {
            console.log(
              'App opened by notification while in foreground:',
              remoteMessage
            );
          }
        );

        unsubscribers.push(unsubscribeOnMessage, unsubscribeOnOpened);

        messaging()
          .getInitialNotification()
          .then((remoteMessage) => {
            console.log(
              'App opened by notification from closed state:',
              remoteMessage
            );
          });
      }
    };

    const initFirebase = async () => {
      const crashlytics = getCrashlytics();
      await setCrashlyticsCollectionEnabled(crashlytics, true);

      const defaultHandler = ErrorUtils.getGlobalHandler();

      ErrorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
        recordError(crashlytics, error);

        if (defaultHandler) {
          defaultHandler(error, isFatal);
        }
      });

      await requestUserPermissions();
    };

    const initAPNS = () => {
      PushNotificationIOS.addEventListener('register', (token) => {
        console.log('APNs Device Token:', token);
        // Send this hex token to your backend server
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

      PushNotificationIOS.requestPermissions({
        alert: true,
        badge: true,
        sound: true,
      });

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

    const initializeApp = async () => {
      try {
        await AutoBeacon.initSDK();
        await AutoBeacon.setAppReleaseMode(false);
        await AutoBeacon.enableSDK();
        await AutoBeacon.setDeviceLocation();
      } catch (error) {
        console.error('Failed to initialize AutoBeacon SDK:', error);
      } finally {
        if (isMounted) {
          setIsSdkReady(true);
        }
      }

      if (!isMounted) {
        return;
      }

      if (Platform.OS === 'ios') {
        await requestNotificationPermissionForIos();
        initAPNS();
      } else if (Platform.OS === 'android') {
        await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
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

  if (!isSdkReady) {
    return <View style={styles.loadingContainer} />;
  }

  return (
    <NavigationContainer ref={navigationRef} onReady={handleNavigationReady}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: {
            backgroundColor: COLORS.primary,
          },
          headerTintColor: COLORS.white,
          headerTitleStyle: {
            fontWeight: 'normal',
          },
        }}
      >
        <Stack.Screen
          name="SplashScreen"
          component={SplashScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="LoginScreen"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="TripSummaryScreen"
          component={TripSummaryScreen}
          options={{
            title: 'AutoBeacon SDK',
            headerBackVisible: false,
          }}
        />
        <Stack.Screen
          name="HomeScreen"
          component={HomeScreen}
          options={getHomeScreenOptions}
        />
        <Stack.Screen
          name="AllTripsScreen"
          component={AllTripsScreen}
          options={{ title: 'All Trips' }}
        />
        <Stack.Screen
          name="TripDetailScreen"
          component={TripDetailScreen}
          options={{ title: 'Trip Detail' }}
        />
        <Stack.Screen
          name="TripMapScreen"
          component={TripMapScreen}
          options={{ title: 'Trip Detail - Map' }}
        />
        <Stack.Screen
          name="TripTrendScreen"
          component={TripTrendScreen}
          options={{ title: 'Trip Trend' }}
        />
        <Stack.Screen
          name="SettingsScreen"
          component={SettingsScreen}
          options={{ title: 'General Settings' }}
        />
        <Stack.Screen
          name="PermissionSettingsScreen"
          component={PermissionSettingsScreen}
          options={{ title: 'Permission Settings' }}
        />
        <Stack.Screen
          name="AISummaryScreen"
          component={AISummaryScreen}
          options={{ title: 'AI Data Insights' }}
        />
        <Stack.Screen
          name="DrivingTutorialsScreen"
          component={DrivingTutorialsScreen}
          options={{ title: 'Safe Driving Tutorials' }}
        />
        <Stack.Screen
          name="DrivingAlertsScreen"
          component={DrivingAlertsScreen}
          options={{ title: 'Driving Alerts' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
});

export default App;