import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AutoBeacon } from '@autobeacon/autobeacon-react-native';

export interface TripSummary {
  response: string;
  numOfTrips: number;
  safeDrivingScore: number;
  drivingDistance: number;
  message: string;
}

export type AuthResult =
  | { status: 'success'; tripSummary: TripSummary }
  | { status: 'invalid_credentials' }
  | { status: 'error'; error: unknown };

export const STORAGE_KEYS = {
  IS_LOGGED_IN: 'isUserLoggedIn',
  USER_NAME: 'loggedInUserName',
  USER_IDENTIFIER: 'loggedInUserIdentifier',
  CACHED_TRIP_SUMMARY: 'cachedTripSummary',
} as const;

export const parseTripSummary = (rawResult: unknown): TripSummary => {
  const parsed =
    typeof rawResult === 'string' ? JSON.parse(rawResult) : rawResult;

  const numTripsRaw =
    Platform.OS === 'ios'
      ? (parsed?.numTrips ?? parsed?.numOfTrips ?? 0)
      : (parsed?.numOfTrips ?? 0);

  return {
    response: String(parsed?.response ?? ''),
    numOfTrips: Number(numTripsRaw) || 0,
    safeDrivingScore: Number(parsed?.safeDrivingScore) || 0,
    drivingDistance: Number(parsed?.drivingDistance) || 0,
    message: String(parsed?.message ?? ''),
  };
};

export const authenticateUser = async (
  name: string,
  identifier: string
): Promise<AuthResult> => {
  try {
    const result = await AutoBeacon.loginOrRegisterNewUser(
      name,
      identifier,
      'My Car',
      'India',
      'Maruti Suzuki',
      '800',
      'TEST123',
      '',
      '',
      ''
    );

    if (!result || result === 'Failure') {
      return { status: 'invalid_credentials' };
    }

    const tripSummary = parseTripSummary(result);
    return { status: 'success', tripSummary };
  } catch (error) {
    return { status: 'error', error };
  }
};

export const saveAuthSession = async (
  name: string,
  identifier: string,
  tripSummary: TripSummary
): Promise<void> => {
  await Promise.all([
    AsyncStorage.setItem(STORAGE_KEYS.USER_NAME, name),
    AsyncStorage.setItem(STORAGE_KEYS.USER_IDENTIFIER, identifier),
    AsyncStorage.setItem(STORAGE_KEYS.IS_LOGGED_IN, 'true'),
    AsyncStorage.setItem(
      STORAGE_KEYS.CACHED_TRIP_SUMMARY,
      JSON.stringify(tripSummary)
    ),
  ]);
};

export const getStoredAuthSession = async (): Promise<{
  isLoggedIn: boolean;
  name: string;
  identifier: string;
  cachedTripSummary: TripSummary | null;
}> => {
  const [isLoggedInRaw, nameRaw, identifierRaw, cachedSummaryRaw] =
    await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.IS_LOGGED_IN),
      AsyncStorage.getItem(STORAGE_KEYS.USER_NAME),
      AsyncStorage.getItem(STORAGE_KEYS.USER_IDENTIFIER),
      AsyncStorage.getItem(STORAGE_KEYS.CACHED_TRIP_SUMMARY),
    ]);

  let cachedTripSummary: TripSummary | null = null;
  if (cachedSummaryRaw) {
    try {
      cachedTripSummary = JSON.parse(cachedSummaryRaw) as TripSummary;
    } catch {
      cachedTripSummary = null;
    }
  }

  return {
    isLoggedIn: isLoggedInRaw === 'true',
    name: nameRaw ?? '',
    identifier: identifierRaw ?? '',
    cachedTripSummary,
  };
};

export const clearAuthSession = async (): Promise<void> => {
  await Promise.all([
    AsyncStorage.removeItem(STORAGE_KEYS.IS_LOGGED_IN),
    AsyncStorage.removeItem(STORAGE_KEYS.USER_NAME),
    AsyncStorage.removeItem(STORAGE_KEYS.USER_IDENTIFIER),
    AsyncStorage.removeItem(STORAGE_KEYS.CACHED_TRIP_SUMMARY),
  ]);
};