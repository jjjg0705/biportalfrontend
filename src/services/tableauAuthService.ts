// Tableau Authentication Service
// Handles pre-authentication and session management for Tableau after IDS login

import config from '@/config';

export interface TableauAuthState {
  isAuthenticated: boolean;
  username: string | null;
  sessionEstablished: boolean;
  lastAuthTime: string | null;
  authError: string | null;
}

export interface TableauSession {
  username: string;
  hasAccess: boolean;
  canEdit: boolean;
  establishedAt: string;
  expiresAt: string;
}

export class TableauAuthService {
  private readonly storageKeys = {
    session: 'tableau_session',
    authState: 'tableau_auth_state'
  };

  private authState: TableauAuthState = {
    isAuthenticated: false,
    username: null,
    sessionEstablished: false,
    lastAuthTime: null,
    authError: null
  };

  constructor() {
    this.loadAuthState();
    
    // 在开发环境中暴露调试方法
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      (window as any).tableauAuthService = this;
      (window as any).debugTableauAuth = () => this.debugAuthStatus();
    }
  }

  /**
   * Load auth state from local storage
   */
  private loadAuthState(): void {
    if (typeof window === 'undefined') return;

    try {
      const storedState = localStorage.getItem(this.storageKeys.authState);
      if (storedState) {
        this.authState = JSON.parse(storedState);
      }
    } catch (error) {
      console.error('Error loading Tableau auth state:', error);
      this.clearAuthState();
    }
  }

  /**
   * 保存认证状态到本地存储
   */
  private saveAuthState(): void {
    if (typeof window === 'undefined') return;

    try {
      localStorage.setItem(this.storageKeys.authState, JSON.stringify(this.authState));
    } catch (error) {
      console.error('Error saving Tableau auth state:', error);
    }
  }

  /**
   * 获取当前 Tableau 认证状态
   */
  getAuthState(): TableauAuthState {
    return { ...this.authState };
  }

  /**
   * 在 IDS 认证成功后立即进行 Tableau 预认证
   * 这是主要的认证入口点
   */
  async authenticateAfterIDS(username: string): Promise<boolean> {
    const callId = Math.random().toString(36).substring(7);
    console.log(`🎯 [${callId}] Starting Tableau pre-authentication after IDS login`);
    console.log(`👤 [${callId}] Username:`, username);

    try {
      this.authState.authError = null;
      this.saveAuthState();

      console.log(`📡 [${callId}] Establishing Tableau session state for user:`, username);
      
      // 创建本地会话状态
      const session = this.createTableauSession(username);
      
      this.authState = {
        isAuthenticated: true,
        username,
        sessionEstablished: true,
        lastAuthTime: new Date().toISOString(),
        authError: null
      };

      // 保存 Tableau 会话信息
      this.saveTableauSession(session);
      this.saveAuthState();

      console.log(`✅ [${callId}] Tableau pre-authentication successful`);
      console.log(`📊 [${callId}] Tableau session state established:`, session);
      return true;
    } catch (error) {
      console.error(`❌ [${callId}] Tableau pre-authentication failed:`, error);
      
      this.authState.authError = error instanceof Error ? error.message : 'Unknown error';
      this.authState.sessionEstablished = false;
      this.saveAuthState();
      
      return false;
    }
  }

  /**
   * 建立 Tableau 会话状态（仅处理本地状态）
   * 注意：实际的 Tableau API 认证现在统一由 idsService.getTableauAccess 处理
   */
  private createTableauSession(username: string): TableauSession {
    return {
      username,
      hasAccess: true, // 假设有访问权限，实际验证在获取报表时进行
      canEdit: false, // 默认只读权限
      establishedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString() // 8小时后过期
    };
  }

  /**
   * 保存 Tableau 会话信息
   */
  private saveTableauSession(session: TableauSession): void {
    if (typeof window === 'undefined') return;

    try {
      localStorage.setItem(this.storageKeys.session, JSON.stringify(session));
    } catch (error) {
      console.error('Error saving Tableau session:', error);
    }
  }

  /**
   * Get Tableau Session
   */
  getTableauSession(): TableauSession | null {
    if (typeof window === 'undefined') return null;

    try {
      const sessionData = localStorage.getItem(this.storageKeys.session);
      if (!sessionData) return null;

      const session: TableauSession = JSON.parse(sessionData);

      // check if the session is expired
      if (new Date(session.expiresAt) < new Date()) {
        console.log('Tableau session expired, clearing');
        this.clearSession();
        return null;
      }

      return session;
    } catch (error) {
      console.error('Error getting Tableau session:', error);
      return null;
    }
  }

  /**
   * 检查 Tableau 会话是否有效
   */
  isSessionValid(): boolean {
    const session = this.getTableauSession();
    return session !== null && this.authState.sessionEstablished;
  }

  /**
   * 刷新 Tableau 会话
   */
  async refreshSession(): Promise<boolean> {
    const currentSession = this.getTableauSession();
    
    if (!currentSession) {
      console.log('Cannot refresh: no current session');
      return false;
    }

    console.log('🔄 Refreshing Tableau session');
    return await this.authenticateAfterIDS(currentSession.username);
  }

  /**
   * 清除 Tableau 会话
   */
  clearSession(): void {
    if (typeof window === 'undefined') return;

    this.resetAuthState();
    localStorage.removeItem(this.storageKeys.session);
    localStorage.removeItem(this.storageKeys.authState);

    console.log('🗑️ Tableau session cleared');
  }

  /**
   * 重置认证状态
   */
  private resetAuthState(): void {
    this.authState = {
      isAuthenticated: false,
      username: null,
      sessionEstablished: false,
      lastAuthTime: null,
      authError: null
    };
  }

  /**
   * 清除认证状态
   */
  private clearAuthState(): void {
    this.resetAuthState();
    this.saveAuthState();
  }

  /**
   * 调试认证状态
   */
  debugAuthStatus(): void {
    const session = this.getTableauSession();
    console.log('=== Tableau Authentication Debug Info ===');
    console.log('Auth State:', this.authState);
    console.log('Current Session:', session);
    console.log('Session Valid:', this.isSessionValid());
    console.log('Tableau Server:', config.TableauServer);
    console.log('Storage Keys Present:', {
      session: !!localStorage.getItem(this.storageKeys.session),
      authState: !!localStorage.getItem(this.storageKeys.authState)
    });
    console.log('=========================================');
  }

  /**
   * 获取会话统计信息
   */
  getSessionStats(): {
    isValid: boolean;
    establishedAt: string | null;
    expiresAt: string | null;
    timeUntilExpiry: number | null;
    username: string | null;
  } {
    const session = this.getTableauSession();
    
    if (!session) {
      return {
        isValid: false,
        establishedAt: null,
        expiresAt: null,
        timeUntilExpiry: null,
        username: null
      };
    }

    const now = new Date();
    const expiryTime = new Date(session.expiresAt);
    const timeUntilExpiry = expiryTime.getTime() - now.getTime();

    return {
      isValid: timeUntilExpiry > 0,
      establishedAt: session.establishedAt,
      expiresAt: session.expiresAt,
      timeUntilExpiry: timeUntilExpiry > 0 ? timeUntilExpiry : 0,
      username: session.username
    };
  }
}

export const tableauAuthService = new TableauAuthService();