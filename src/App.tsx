import React, { useEffect } from 'react';
import { useGameStore } from './store/gameStore';
import { HomeScreen } from './components/screens/HomeScreen';
import { ModeSelectScreen } from './components/screens/ModeSelectScreen';
import { GameScreen } from './components/screens/GameScreen';
import { ShopScreen } from './components/screens/ShopScreen';
import { RankingScreen } from './components/screens/RankingScreen';
import { AchievementsScreen } from './components/screens/AchievementsScreen';
import { SettingsScreen } from './components/screens/SettingsScreen';
import { MultiplayerScreen } from './components/screens/MultiplayerScreen';
import { setSoundEnabled, setSoundVolume } from './utils/sounds';

const SCREENS: Record<string, React.FC> = {
  home: HomeScreen,
  mode_select: ModeSelectScreen,
  game: GameScreen,
  shop: ShopScreen,
  ranking: RankingScreen,
  achievements: AchievementsScreen,
  settings: SettingsScreen,
  multiplayer: MultiplayerScreen,
};

export default function App() {
  const { screen, notification, clearNotification, soundEnabled, soundVolume } = useGameStore();

  // Sync sound settings on mount
  useEffect(() => {
    setSoundEnabled(soundEnabled);
    setSoundVolume(soundVolume);
  }, []);

  const ScreenComponent = SCREENS[screen] ?? HomeScreen;

  const notifColors: Record<string, string> = {
    info: '#3498db',
    success: '#2ecc71',
    error: '#e74c3c',
  };

  return (
    <div style={{ width: '100%', height: '100%', background: '#000', position: 'relative' }}>
      <ScreenComponent />

      {/* Global notification toast */}
      {notification && (
        <div
          className="toast"
          style={{
            background: `${notifColors[notification.type] ?? '#333'}22`,
            border: `1px solid ${notifColors[notification.type] ?? '#333'}`,
            backdropFilter: 'blur(10px)',
            borderRadius: 12,
            padding: '10px 20px',
            fontSize: 14,
            fontWeight: 600,
            color: '#fff',
            maxWidth: 380,
            textAlign: 'center',
            boxShadow: `0 8px 24px rgba(0,0,0,0.5)`,
          }}
          onClick={clearNotification}
        >
          {notification.message}
        </div>
      )}
    </div>
  );
}
