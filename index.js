import {AppRegistry} from 'react-native';
import {App} from './src/app/App';
import {name as appName} from './app.json';
import {registerBackgroundHandlers} from './src/services/push';

registerBackgroundHandlers();

AppRegistry.registerComponent(appName, () => App);
