import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { detectAndSelectStorage, getActiveStorage } from '../storage/runtime';

export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'cat_feeder_theme';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  /** 从后端同步或导入 v2 备份时更新当前主题（不重复触发远程写入） */
  syncThemeFromExternal: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function applyThemeToDom(mode: ThemeMode) {
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', mode === 'dark' ? '#141210' : '#D97736');
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  // 启动探测存储模式后，从对应存储读取持久化的主题偏好
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { storage, mode } = await detectAndSelectStorage();
        const prefs = await storage.getPreferences();
        if (
          mounted &&
          (prefs.theme === 'light' || prefs.theme === 'dark')
        ) {
          // 在 SQLite 家庭主机模式下，以服务端存储为准；便携模式下仅在 localStorage 为空时回补
          const hasLocal = !!localStorage.getItem(THEME_STORAGE_KEY);
          if (mode === 'sqlite_server' || !hasLocal) {
            setThemeState(prefs.theme);
            try {
              localStorage.setItem(THEME_STORAGE_KEY, prefs.theme);
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const syncThemeFromExternal = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    applyThemeToDom(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    applyThemeToDom(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
    getActiveStorage()
      .savePreferences({ theme: mode })
      .catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
      syncThemeFromExternal,
    }),
    [theme, setTheme, toggleTheme, syncThemeFromExternal]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
