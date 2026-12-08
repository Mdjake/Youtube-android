import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installAudioGuard } from './lib/audio';

// WebView kabhi video ko chup kar deta hai — play pe wapas on karo
installAudioGuard();

createRoot(document.getElementById('root')!).render(<App />);
