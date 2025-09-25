'use client';

import React, { createContext, useContext, useReducer, useEffect, useState, ReactNode } from 'react';
import { AuthState, idsService } from '@/services/idsService';
import { DashboardData, CategoryData, dataService } from '@/services/dataService';
import { tableauAuthService, TableauAuthState } from '@/services/tableauAuthService';

interface AppState {
  auth: AuthState;
  tableauAuth: TableauAuthState;
  categories: CategoryData[];
  dashboards: DashboardData[];
  isLoading: boolean;
  error: string | null;
  lastUpdated: string | null;
}

type AppAction =
  | { type: 'SET_AUTH'; payload: AuthState }
  | { type: 'SET_TABLEAU_AUTH'; payload: TableauAuthState }
  | { type: 'SET_CATEGORIES'; payload: CategoryData[] }
  | { type: 'SET_DASHBOARDS'; payload: DashboardData[] }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_LAST_UPDATED'; payload: string }
  | { type: 'LOGOUT' };

const initialState: AppState = {
  auth: {
    isAuthenticated: false,
    user: null,
    token: null,
    refreshToken: null,
  },
  tableauAuth: {
    isAuthenticated: false,
    username: null,
    sessionEstablished: false,
    lastAuthTime: null,
    authError: null,
  },
  categories: [],
  dashboards: [],
  isLoading: false,
  error: null,
  lastUpdated: null,
};

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_AUTH':
      return { ...state, auth: action.payload };
    case 'SET_TABLEAU_AUTH':
      return { ...state, tableauAuth: action.payload };
    case 'SET_CATEGORIES':
      return { ...state, categories: action.payload };
    case 'SET_DASHBOARDS':
      return { ...state, dashboards: action.payload };
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'SET_LAST_UPDATED':
      return { ...state, lastUpdated: action.payload };
    case 'LOGOUT':
      return {
        ...initialState,
        categories: state.categories, // Keep categories data
      };
    default:
      return state;
  }
}

interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  login: (returnUrl?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshDashboards: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export { AppContext };

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

interface AppProviderProps {
  children: ReactNode;
}

export function AppProvider({ children }: AppProviderProps) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [isInitializing, setIsInitializing] = useState(true);

  // Initialize auth state on mount
  useEffect(() => {
    const initializeAuth = async () => {
      // Skip authentication check if we're on the callback page
      // The callback page will handle authentication itself
      const isCallbackPage = window.location.pathname === '/callback';
      
      if (isCallbackPage) {
        setIsInitializing(false);
        return;
      }
      
      const authState = idsService.getAuthState();
      dispatch({ type: 'SET_AUTH', payload: authState });
      
      // If not authenticated, redirect to SSO
      if (!authState.isAuthenticated) {
        // Clear browser history to prevent back navigation to authenticated pages
        if (window.history.length > 1) {
          window.history.replaceState(null, '', window.location.href);
        }
        await idsService.login(window.location.pathname);
        return;
      }
      
      // If authenticated, ensure Tableau authentication is also completed
      console.log('User is authenticated, ensuring Tableau authentication...');
      try {
        await idsService.ensureTableauAuth();
      } catch (error) {
        console.error('Failed to ensure Tableau authentication:', error);
      }
      
      setIsInitializing(false);
    };

    initializeAuth();
  }, []);

  // Add history management to prevent back navigation after logout
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      // Skip if we're on callback page (authentication in progress)
      const isCallbackPage = window.location.pathname === '/callback';
      if (isCallbackPage) {
        return;
      }
      
      // If user is not authenticated and tries to navigate back, redirect to login
      if (!state.auth.isAuthenticated) {
        window.history.pushState(null, '', window.location.href);
        idsService.login(window.location.pathname);
      }
    };

    // Skip if we're on callback page (authentication in progress)
    const isCallbackPage = window.location.pathname === '/callback';
    
    // Prevent back navigation for unauthenticated users (but not on callback page)
    if (!state.auth.isAuthenticated && !isCallbackPage) {
      window.history.pushState(null, '', window.location.href);
      window.addEventListener('popstate', handlePopState);
    }

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [state.auth.isAuthenticated]);

  // Load initial data only when authenticated
  useEffect(() => {
    if (!state.auth.isAuthenticated || isInitializing) {
      return;
    }

    const loadInitialData = async () => {
      dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });

      try {
        // Load categories first
        const categories = await dataService.getCategories();
        dispatch({ type: 'SET_CATEGORIES', payload: categories });

        // Load all dashboards (no category filter)
        const dashboards = await dataService.getDashboards();
        dispatch({ type: 'SET_DASHBOARDS', payload: dashboards });
        
        dispatch({ type: 'SET_LAST_UPDATED', payload: new Date().toISOString() });
      } catch (error) {
        console.error('Error loading initial data:', error);
        dispatch({ type: 'SET_ERROR', payload: error instanceof Error ? error.message : 'Failed to load data' });
      } finally {
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    };

    loadInitialData();
  }, [state.auth.isAuthenticated, isInitializing]);

  // Monitor Tableau authentication status
  useEffect(() => {
    if (!state.auth.isAuthenticated) {
      return;
    }

    // Check Tableau auth status periodically
    const checkTableauAuth = () => {
      const tableauAuthState = tableauAuthService.getAuthState();
      dispatch({ type: 'SET_TABLEAU_AUTH', payload: tableauAuthState });
    };

    // Initial check
    checkTableauAuth();

    // Check every 5 minutes
    const interval = setInterval(checkTableauAuth, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [state.auth.isAuthenticated]);

  // (category selection removed, no reload on category change)

  const login = async (returnUrl?: string) => {
    await idsService.login(returnUrl);
  };

  const logout = async () => {
    // First clear the local state immediately and completely
    dispatch({ type: 'LOGOUT' });
    
    // Force a complete state reset
    dispatch({ 
      type: 'SET_AUTH', 
      payload: {
        isAuthenticated: false,
        user: null,
        token: null,
        refreshToken: null,
      }
    });
    
    // Clear any cached data in context
  dispatch({ type: 'SET_CATEGORIES', payload: [] });
    dispatch({ type: 'SET_DASHBOARDS', payload: [] });
    dispatch({ type: 'SET_ERROR', payload: null });
    
    // Clear browser history to prevent back navigation
    if (typeof window !== 'undefined') {
      // Replace current history entry
      window.history.replaceState(null, '', '/');
      
      // Clear the entire history stack by replacing with a single entry
      window.history.pushState(null, '', '/');
      
      // Prevent future back navigation
      const preventBack = () => {
        window.history.pushState(null, '', '/');
      };
      
      window.addEventListener('popstate', preventBack);
      
      // Clean up after a short delay (the redirect will happen anyway)
      setTimeout(() => {
        window.removeEventListener('popstate', preventBack);
      }, 1000);
    }
    
    // Then clear auth service data and redirect
    // Note: idsService.logout() will redirect immediately, so no code after it will execute
    await idsService.logout();
  };



  const refreshDashboards = async () => {
    try {
      dispatch({ type: 'SET_ERROR', payload: null });
      const dashboards = await dataService.getDashboards();
      dispatch({ type: 'SET_DASHBOARDS', payload: dashboards });
      dispatch({ type: 'SET_LAST_UPDATED', payload: new Date().toISOString() });
    } catch (error) {
      console.error('Error refreshing dashboards:', error);
      dispatch({ type: 'SET_ERROR', payload: error instanceof Error ? error.message : 'Failed to refresh dashboards' });
    }
  };

  const refreshCategories = async () => {
    try {
      dispatch({ type: 'SET_ERROR', payload: null });
      const categories = await dataService.getCategories();
      dispatch({ type: 'SET_CATEGORIES', payload: categories });
    } catch (error) {
      console.error('Error refreshing categories:', error);
      dispatch({ type: 'SET_ERROR', payload: error instanceof Error ? error.message : 'Failed to refresh categories' });
    }
  };

  const contextValue: AppContextType = {
    state,
    dispatch,
    login,
    logout,
    refreshDashboards,
  };

  // Show nothing while initializing (auth check + potential redirect)
  if (isInitializing) {
    return null;
  }

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}
