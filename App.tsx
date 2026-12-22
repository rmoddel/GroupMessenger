import React from 'react';
import { StatusBar, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootStackParamList } from './src/types';
import { HomeScreen } from './src/screens/HomeScreen';
import { ContactsScreen } from './src/screens/ContactsScreen';
import { GroupScreen } from './src/screens/GroupScreen';
import { ComposeScreen } from './src/screens/ComposeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TwilioConfigScreen } from './src/screens/TwilioConfigScreen';
import { ActivityScreen } from './src/screens/ActivityScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { QueueDetailScreen } from './src/screens/QueueDetailScreen';
import { QueueProvider } from './src/context/QueueContext';
import { QueueBanner } from './src/components/QueueBanner';

const Stack = createNativeStackNavigator<RootStackParamList>();

function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <QueueProvider>
        <NavigationContainer>
          <View style={{ flex: 1 }}>
            <StatusBar barStyle="dark-content" backgroundColor="#fff" />
            <QueueBanner />
            <Stack.Navigator
              initialRouteName="Home"
              screenOptions={{
                headerStyle: {
                  backgroundColor: '#fff',
                },
                headerTintColor: '#333',
                headerTitleStyle: {
                  fontWeight: '600',
                },
                headerShadowVisible: true,
              }}
            >
              <Stack.Screen
                name="Home"
                component={HomeScreen}
                options={{ title: 'Group Messenger' }}
              />
              <Stack.Screen
                name="Contacts"
                component={ContactsScreen}
                options={{ title: 'Select Contacts' }}
              />
              <Stack.Screen
                name="Group"
                component={GroupScreen}
                options={{ title: 'Group' }}
              />
              <Stack.Screen
                name="Compose"
                component={ComposeScreen}
                options={{ title: 'Compose Message' }}
              />
              <Stack.Screen
                name="Settings"
                component={SettingsScreen}
                options={{ title: 'Delivery Settings' }}
              />
              <Stack.Screen
                name="TwilioConfig"
                component={TwilioConfigScreen}
                options={{ title: 'Twilio Workspace' }}
              />
              <Stack.Screen
                name="Activity"
                component={ActivityScreen}
                options={{ title: 'Message Activity' }}
              />
              <Stack.Screen
                name="History"
                component={HistoryScreen}
                options={{ title: 'Message History' }}
              />
              <Stack.Screen
                name="QueueDetail"
                component={QueueDetailScreen}
                options={{ title: 'Sending Progress' }}
              />
            </Stack.Navigator>
          </View>
        </NavigationContainer>
      </QueueProvider>
    </SafeAreaProvider>
  );
}

export default App;
