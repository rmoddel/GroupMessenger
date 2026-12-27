import React from 'react';
import { StatusBar } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootStackParamList } from './src/types';
import { HomeScreen } from './src/screens/HomeScreen';
import { ContactsScreen } from './src/screens/ContactsScreen';
import { GroupScreen } from './src/screens/GroupScreen';
import { ComposeScreen } from './src/screens/ComposeScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

function App(): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <Stack.Navigator
          initialRouteName="Home"
          screenOptions={{
            headerStyle: {
              backgroundColor: '#fff',
            },
            headerTintColor: '#152E38',
            headerTitleStyle: {
              fontWeight: '600',
            },
            headerShadowVisible: false,
            headerTitleAlign: 'center',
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
            options={{ title: 'Choose contacts' }}
          />
          <Stack.Screen
            name="Group"
            component={GroupScreen}
            options={{ title: 'Group' }}
          />
          <Stack.Screen
            name="Compose"
            component={ComposeScreen}
            options={{ title: 'New message' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default App;
