import config from '@/config';
import { tableauAuthService } from './tableauAuthService';
import { dataService } from './dataService';

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  roles: string[];
  departments: string[];
  lastLogin: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  refreshToken: string | null;
}

// OpenID Connect Discovery 配置接口
export interface IDSDiscoveryConfig {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  end_session_endpoint: string;
  jwks_uri: string;
  scopes_supported: string[];
  response_types_supported: string[];
  grant_types_supported: string[];
}

export class IdsService {
  private readonly clientId: string;
  private readonly authorityUrl: string;
  private idsConfig: IDSDiscoveryConfig | null = null;
  private configPromise: Promise<IDSDiscoveryConfig> | null = null;
  
  // 防止重复认证
  private static isHandlingCallback = false;
  
  private readonly storageKeys = {
    token: 'access_token',
    refreshToken: 'refresh_token',
    user: 'user_data',
    idsConfig: 'ids_discovery_config',
  };

  constructor() {
    this.clientId = config.SSO_ClientId;
    this.authorityUrl = config.SSO_AuthorityUrl;
    console.log('IdsService initialized with clientId:', this.clientId);
    
    this.loadIDSConfigFromCache();

    this.initializeIDS();
    
    // 在开发环境中暴露调试方法到全局
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
      (window as any).idsService = this;
      (window as any).debugAuth = () => this.debugAuthStatus();
      (window as any).debugIDSConfig = () => this.debugIDSConfig();
    }
  }

  /**
   * Initialize IDS configuration - get OpenID Connect Discovery config
   */
  private async initializeIDS(): Promise<void> {
    try {
      if (this.idsConfig) {
        return;
      }

      // if already in request, wait for result
      if (this.configPromise) {
        this.idsConfig = await this.configPromise;
        return;
      }

      console.log('Initializing IDS configuration from Discovery endpoint...');

      // create request Promise
      this.configPromise = this.fetchIDSConfiguration();
      this.idsConfig = await this.configPromise;
      
      console.log('IDS configuration initialized successfully');
      this.saveIDSConfig(this.idsConfig);
      
    } catch (error) {
      console.error('Failed to initialize IDS configuration:', error);
      // try to load from cache
      this.loadIDSConfigFromCache();
    } finally {
      this.configPromise = null;
    }
  }

  /**
   * fetch IDS Discovery configuration
   */
  private async fetchIDSConfiguration(): Promise<IDSDiscoveryConfig> {
    const discoveryUrl = `${this.authorityUrl}/.well-known/openid-configuration`;
    
    console.log('Fetching IDS Discovery config from:', discoveryUrl);
    
    // create AbortController with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    try {
      const response = await fetch(discoveryUrl, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Failed to fetch IDS configuration: ${response.status} ${response.statusText}`);
      }

      const config = await response.json();

      // check required fields
      const requiredFields = ['issuer', 'authorization_endpoint', 'token_endpoint', 'userinfo_endpoint'];
      for (const field of requiredFields) {
        if (!config[field]) {
          throw new Error(`Missing required field in IDS configuration: ${field}`);
        }
      }

      console.log('IDS Discovery config received:');
      return config as IDSDiscoveryConfig;
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  /**
   * Save IDS configuration to local storage
   */
  private saveIDSConfig(config: IDSDiscoveryConfig): void {
    if (typeof window === 'undefined') return;

    try {
      const configWithTimestamp = {
        ...config,
        cachedAt: new Date().toISOString()
      };
      localStorage.setItem(this.storageKeys.idsConfig, JSON.stringify(configWithTimestamp));
    } catch (error) {
      console.error('Error saving IDS config:', error);
    }
  }

  /**
   * Loaded IDS config from cache
   */
  private loadIDSConfigFromCache(): void {
    if (typeof window === 'undefined') return;

    try {
      const cachedConfig = localStorage.getItem(this.storageKeys.idsConfig);
      if (cachedConfig) {
        const parsed = JSON.parse(cachedConfig);
        const cachedAt = new Date(parsed.cachedAt);
        const now = new Date();

        // cache validity period 24 hours
        if (now.getTime() - cachedAt.getTime() < 24 * 60 * 60 * 1000) {
          delete parsed.cachedAt;
          this.idsConfig = parsed as IDSDiscoveryConfig;
          console.log('Loaded IDS config from cache');
        } else {
          console.log('Cached IDS config expired');
          localStorage.removeItem(this.storageKeys.idsConfig);
        }
      }
    } catch (error) {
      console.error('Error loading IDS config from cache:', error);
    }
  }

  /**
   * Get current IDS configuration, initialize if not present
   */
  async getIDSConfig(): Promise<IDSDiscoveryConfig> {
    if (!this.idsConfig) {
      await this.initializeIDS();
    }
    
    if (!this.idsConfig) {
      throw new Error('Failed to load IDS configuration');
    }
    
    return this.idsConfig;
  }

  // Initialize authentication state from storage
  getAuthState(): AuthState {
    if (typeof window === 'undefined') {
      return {
        isAuthenticated: false,
        user: null,
        token: null,
        refreshToken: null,
      };
    }

    const token = localStorage.getItem(this.storageKeys.token);
    const refreshToken = localStorage.getItem(this.storageKeys.refreshToken);
    const userData = localStorage.getItem(this.storageKeys.user);

    let user: User | null = null;
    if (userData) {
      try {
        user = JSON.parse(userData);
      } catch (error) {
        console.error('Error parsing user data:', error);
      }
    }

    const isAuthenticated = !!(token && user && this.isTokenValid(token));

    return {
      isAuthenticated,
      user,
      token,
      refreshToken,
    };
  }

  // Check if token is valid (not expired)
  private isTokenValid(token: string): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const currentTime = Math.floor(Date.now() / 1000);
      return payload.exp > currentTime;
    } catch (error) {
      return false;
    }
  }

  // Generate random state for security
  private generateRandomState(): string {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }

  // Generate random nonce for security
  private generateRandomNonce(): string {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }

  // Login with SSO
  async login(returnUrl?: string): Promise<void> {
    try {
      // make sure IDS configuration is loaded
      const idsConfig = await this.getIDSConfig();
      
      const state = this.generateRandomState();
      const nonce = this.generateRandomNonce();
      
      // decide redirect_uri based on environment
      const isDevMode = window.location.port === '3000';
      const redirectUri = isDevMode
        ? 'http://localhost:3000/callback'  // Next.js development server
        : 'http://localhost/callback';      // IIS production server

      const params = new URLSearchParams();
      params.append('client_id', this.clientId);
      params.append('redirect_uri', redirectUri);
      params.append('response_type', 'token id_token');
      params.append('scope', 'openid email e1SystemAPI');
      params.append('state', state);
      params.append('nonce', nonce);

      // use dynamically obtained authorization endpoint
      const authUrl = `${idsConfig.authorization_endpoint}?${params.toString()}`;
      console.log('Redirecting to IDS login using dynamic endpoint:', authUrl);
      console.log('Redirect URI:', redirectUri);
      
      window.location.href = authUrl;
    } catch (error) {
      console.error('Failed to initialize login:', error);
    }
  }

  // Handle callback from SSO
  async handleCallback(code: string, state?: string): Promise<AuthState> {
    try {
      const response = await fetch(`${this.authorityUrl}/connect/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: this.clientId,
          code,
          redirect_uri: window.location.origin + '/auth/callback',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to exchange code for token');
      }

      const tokenData = await response.json();
      const userInfo = await this.getUserInfo(tokenData.access_token);

      // Store tokens and user data
      localStorage.setItem(this.storageKeys.token, tokenData.access_token);
      localStorage.setItem(this.storageKeys.refreshToken, tokenData.refresh_token);
      localStorage.setItem(this.storageKeys.user, JSON.stringify(userInfo));

      console.log('IDS Authentication successful (Authorization Code Flow)');

      console.log('Starting Tableau pre-authentication...');
      try {
        const tableauAuthSuccess = await tableauAuthService.authenticateAfterIDS(
          userInfo.username
        );
        
        if (tableauAuthSuccess) {
          console.log('Tableau pre-authentication completed successfully');
        } else {
          console.warn('Tableau pre-authentication failed, but continuing with IDS auth');
        }
      } catch (tableauError) {
        console.error('Tableau pre-authentication error:', tableauError);
        // 不阻止 IDS 认证，只是记录错误
      }

      return {
        isAuthenticated: true,
        user: userInfo,
        token: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
      };
    } catch (error) {
      console.error('Error handling auth callback:', error);
      throw error;
    }
  }

  // Handle Implicit Flow callback from URL fragment
  async handleImplicitCallback(): Promise<AuthState> {
    console.log('🔄 handleImplicitCallback called');
    
    // 防止重复处理回调（React 严格模式可能导致重复调用）
    if (IdsService.isHandlingCallback) {
      console.log('⚠️ Callback already being handled, skipping duplicate call');
      // 等待当前认证完成，然后返回最新状态
      let attempts = 0;
      while (IdsService.isHandlingCallback && attempts < 50) {
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
      }
      return this.getAuthState();
    }
    
    IdsService.isHandlingCallback = true;
    
    try {
      // 检查 URL fragment 是否存在
      const hash = window.location.hash.substring(1);
      if (!hash) {
        console.warn('No hash fragment found in URL');
        return this.getAuthState();
      }
      
      // 从 URL fragment 解析参数
      const params = new URLSearchParams(hash);
      
      const accessToken = params.get('access_token');
      const idToken = params.get('id_token');
      const state = params.get('state');
      const error = params.get('error');

      console.log('Callback received:', { 
        hasAccessToken: !!accessToken, 
        hasIdToken: !!idToken, 
        state, 
        error 
      });

      if (error) {
        throw new Error(`Authentication error: ${error}`);
      }

      if (!accessToken || !idToken) {
        throw new Error('Missing tokens in callback');
      }

      const userInfo = await this.getUserInfo(accessToken);

      localStorage.setItem(this.storageKeys.token, accessToken);
      localStorage.setItem('id_token', idToken);
      localStorage.setItem(this.storageKeys.user, JSON.stringify(userInfo));

      console.log('IDS Authentication successful, user info stored:', userInfo);

      console.log('Starting Tableau pre-authentication...');
      try {
        const tableauAuthSuccess = await tableauAuthService.authenticateAfterIDS(
          userInfo.username
        );
        
        if (tableauAuthSuccess) {
          console.log('Tableau pre-authentication completed successfully');
        } else {
          console.warn('Tableau pre-authentication failed, but continuing with IDS auth');
        }
      } catch (tableauError) {
        console.error('Tableau pre-authentication error:', tableauError);
      }

      // clear URL fragment
      window.location.hash = '';

      console.log('🏁 handleImplicitCallback completed');
      return {
        isAuthenticated: true,
        user: userInfo,
        token: accessToken,
        refreshToken: null, // Implicit Flow 通常不返回 refresh_token
      };
    } catch (error) {
      console.error('Error handling implicit callback:', error);
      // 清理可能的部分状态
      IdsService.isHandlingCallback = false;
      throw error;
    } finally {
      // 无论成功失败都要重置标记
      IdsService.isHandlingCallback = false;
    }
  }

  // Get user information from token
  async getUserInfo(token: string): Promise<User> {
    try {
      // 尝试使用动态配置的 userinfo 端点
      const idsConfig = await this.getIDSConfig();
      const userinfoEndpoint = idsConfig.userinfo_endpoint;
      
      console.log('Getting user info from dynamic endpoint:', userinfoEndpoint);
      
      const response = await fetch(userinfoEndpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        console.warn(`❌ Dynamic userinfo endpoint failed: ${response.status} ${response.statusText}`);
        throw new Error(`Failed to get user info: ${response.status} ${response.statusText}`);
      }

      const userInfo = await response.json();
      console.log('✅ User info retrieved successfully from dynamic endpoint');
      
      return {
        id: userInfo.sub,
        username: userInfo.given_name || userInfo.email,
        email: userInfo.email,
        displayName: userInfo.given_name || userInfo.email,
        roles: userInfo.role ? (Array.isArray(userInfo.role) ? userInfo.role : [userInfo.role]) : [],
        departments: userInfo.business_unit ? [userInfo.business_unit] : [],
        lastLogin: new Date().toISOString(),
      };
    } catch (error) {
      console.warn('❌ Failed to get user info from dynamic endpoint, trying fallback:', error);
      
      try {
        // 回退到硬编码端点
        console.log('Trying fallback userinfo endpoint...');
        const response = await fetch(`${this.authorityUrl}/connect/userinfo`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to get user info from fallback endpoint: ${response.status} ${response.statusText}`);
        }

        const userInfo = await response.json();
        console.log('✅ User info retrieved successfully from fallback endpoint');
        
        return {
          id: userInfo.sub,
          username: userInfo.given_name || userInfo.email,
          email: userInfo.email,
          displayName: userInfo.given_name || userInfo.email,
          roles: userInfo.role ? (Array.isArray(userInfo.role) ? userInfo.role : [userInfo.role]) : [],
          departments: userInfo.business_unit ? [userInfo.business_unit] : [],
          lastLogin: new Date().toISOString(),
        };
      } catch (fallbackError) {
        console.error('❌ Both userinfo endpoints failed:', fallbackError);
        throw fallbackError;
      }
    }
  }

  // Check if Tableau authentication is valid (authentication should have happened during login)
  async ensureTableauAuth(): Promise<boolean> {
    const authState = this.getAuthState();
    if (!authState.isAuthenticated || !authState.token || !authState.user) {
      console.warn('User not authenticated with IDS, skipping Tableau auth check');
      return false;
    }

    console.log('Checking Tableau authentication status...');
    
    try {
      // Check if Tableau session is already valid (should be from login process)
      const isTableauValid = tableauAuthService.isSessionValid();
      if (isTableauValid) {
        console.log('Tableau session is valid');
        return true;
      } else {
        console.warn('⚠️ Tableau session not found - this may indicate an issue with login process');
        return false;
      }
    } catch (error) {
      console.error('❌ Error checking Tableau authentication status:', error);
      return false;
    }
  }

  // Get Tableau access permissions and trusted URL for a specific report
  async getTableauAccess(reportPath: string): Promise<{
    success: boolean;
    trustedUrl?: string;
    canEdit?: boolean;
    userName?: string;
    ownerName?: string;
    error?: string;
    needLogin?: boolean;
  }> {
    try {
      console.log('Getting Tableau access for report:', reportPath);
      
      // Ensure user is authenticated first
      const authState = this.getAuthState();
      if (!authState.isAuthenticated || !authState.token) {
        console.warn('User not authenticated, cannot access Tableau report');
        return {
          success: false,
          error: 'User not authenticated',
          needLogin: true
        };
      }

      // Ensure Tableau authentication is completed
      const tableauAuthSuccess = await this.ensureTableauAuth();
      if (!tableauAuthSuccess) {
        console.warn('Tableau authentication failed, but continuing with API call...');
      }

      // Call the API to get Tableau access
      const apiUrl = `${config.ApiBase}/api/viz?path=${encodeURIComponent(reportPath)}`;
      console.log('Calling Tableau API:', apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authState.token}`,
          'Content-Type': 'application/json',
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      
      // 详细记录 API 响应
      console.log('📊 Tableau API Response:', {
        path: reportPath,
        hasAccess: result.HasAccess,
        trustedUrl: result.TrustedUrl,
        canEdit: result.CanEdit,
        userName: result.UserName,
        ownerName: result.OwnerName,
        needLogin: result.NeedLogin,
        errorMessage: result.ErrorMessage
      });
      
      if (result.HasAccess) {
        console.log('✅ Tableau access granted for report:', reportPath);
        
        // 解析和验证 trusted URL
        if (result.TrustedUrl) {
          const urlParts = result.TrustedUrl.split('/');
          console.log('🔗 Trusted URL analysis:', {
            fullUrl: result.TrustedUrl,
            server: config.TableauServer,
            ticket: urlParts.find((part: string) => part.includes(':')),
            path: urlParts.slice(-3).join('/') // 最后3个部分：views/workbook/dashboard
          });
        }
        
        return {
          success: true,
          trustedUrl: result.TrustedUrl,
          canEdit: result.CanEdit,
          userName: result.UserName,
          ownerName: result.OwnerName
        };
      } else {
        console.warn('❌ Tableau access denied for report:', reportPath);
        return {
          success: false,
          error: result.ErrorMessage || 'Access denied',
          needLogin: result.NeedLogin
        };
      }
      
    } catch (error) {
      console.error('❌ Tableau access verification failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error, please try again later'
      };
    }
  }

  // Convenience method to get just the Tableau trusted URL using a test path
  // This is needed because Tableau trusted URLs are per-dashboard, not global
  async getTableauTrustedUrl(): Promise<string | null> {
    try {
      // Use a test path to get the trusted URL base for general Tableau access
      // This helps establish the trusted session before accessing specific dashboards
      const testPath = 'views/dummy/sso'; // 这可能是一个有效的测试路径
      console.log('Getting Tableau trusted URL using test path:', testPath);
      
      const result = await this.getTableauAccess(testPath);
      if (result.success && result.trustedUrl) {
        console.log('✅ Tableau trusted URL obtained successfully');
        return result.trustedUrl;
      }
      
      if (result.error) {
        console.warn('Failed to get Tableau trusted URL:', result.error);
        // 这可能是正常的，如果 dummy 路径不存在
        if (result.error.includes('404') || result.error.includes('not found')) {
          console.log('Test path not found, but this may be expected - Tableau trusted auth may still work for real dashboards');
        }
      }
      
      return null;
    } catch (error) {
      console.error('Error getting Tableau trusted URL:', error);
      return null;
    }
  }

  // Test Tableau server connectivity and trusted authentication capability
  async testTableauConnectivity(): Promise<boolean> {
    try {
      console.log('Testing Tableau server connectivity...');
      
      // 首先测试基本连接
      const tableauServerUrl = config.TableauServer;
      
      // 然后测试是否能获取 trusted URL（即使路径不存在）
      const trustedUrl = await this.getTableauTrustedUrl();
      
      if (trustedUrl) {
        console.log('✅ Tableau trusted authentication is working');
        return true;
      } else {
        console.log('⚠️ Could not establish trusted URL, but server may still be accessible');
        return false;
      }
    } catch (error) {
      console.warn('Tableau connectivity test failed:', error);
      return false;
    }
  }

  // Clear all cached tokens and user data
  clearAllCache(): void {
    if (typeof window !== 'undefined') {
      // 重置防重复认证标记
      IdsService.isHandlingCallback = false;
      
      // Clear localStorage items
      localStorage.removeItem(this.storageKeys.token);
      localStorage.removeItem(this.storageKeys.refreshToken);
      localStorage.removeItem(this.storageKeys.user);
      
      // Clear any additional cached items
      localStorage.removeItem('id_token');
      
      console.log('🗑️ Clearing Tableau session...');
      tableauAuthService.clearSession();
      
      // Clear sessionStorage items if any
      sessionStorage.clear();
      
      // Clear all cookies related to IdentityServer
      document.cookie.split(";").forEach((c) => {
        const eqPos = c.indexOf("=");
        const name = eqPos > -1 ? c.substr(0, eqPos) : c;
        document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
        document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" + window.location.hostname;
      });
      
      // Make method available globally for debugging
      (window as any).clearAuthCache = () => this.clearAllCache();
      
      console.log('All authentication cache and cookies cleared');
    }
  }

  // Force logout with complete session termination
  async forceLogout(): Promise<void> {
    // Clear all local data first
    this.clearAllCache();
    
    // Clear data service cache
    dataService.clearCache();
    
    try {
      // 尝试使用动态配置的注销端点
      const idsConfig = await this.getIDSConfig();
      const logoutUrl = `${idsConfig.end_session_endpoint}?post_logout_redirect_uri=${encodeURIComponent(window.location.origin)}`;
      console.log('Logging out using dynamic endpoint:', logoutUrl);
      window.location.href = logoutUrl;
    } catch (error) {
      console.error('❌ Failed to get dynamic logout endpoint, using fallback:', error);
      // 回退到硬编码端点
      const logoutUrl = `${this.authorityUrl}/connect/endsession?post_logout_redirect_uri=${encodeURIComponent(window.location.origin)}`;
      console.log('Using fallback logout endpoint:', logoutUrl);
      window.location.href = logoutUrl;
    }
  }

  // Logout - clear all data and redirect to login
  async logout(): Promise<void> {
    console.log('🚪 Starting logout process...');
    
    // Clear browser history before doing anything else
    if (typeof window !== 'undefined') {
      // Clear history stack
      const clearHistory = () => {
        window.history.replaceState(null, '', '/');
        // Add a new state that we can control
        window.history.pushState({ loggedOut: true }, '', '/');
      };
      
      clearHistory();
      
      // Prevent back navigation during logout process
      const preventBack = (event: PopStateEvent) => {
        clearHistory();
        // If they try to go back, immediately redirect to login
        const loginUrl = `${this.authorityUrl}/connect/authorize?client_id=${this.clientId}&redirect_uri=${encodeURIComponent(window.location.origin + '/callback')}&response_type=token id_token&scope=openid email e1SystemAPI&state=${this.generateRandomState()}&nonce=${this.generateRandomNonce()}&prompt=login`;
        window.location.replace(loginUrl);
      };
      
      window.addEventListener('popstate', preventBack);
      
      // Remove listener after logout completes
      setTimeout(() => {
        window.removeEventListener('popstate', preventBack);
      }, 500);
    }
    
    // Clear all cached data first - comprehensive cleanup
    this.clearAllCache();
    
    // Clear data service cache
    dataService.clearCache();
    
    // Additional comprehensive cleanup
    if (typeof window !== 'undefined') {
      // Clear all localStorage
      try {
        localStorage.clear();
      } catch (e) {
        console.warn('Failed to clear localStorage:', e);
      }
      
      // Clear all sessionStorage
      try {
        sessionStorage.clear();
      } catch (e) {
        console.warn('Failed to clear sessionStorage:', e);
      }
      
      // Clear all cookies
      document.cookie.split(";").forEach((cookie) => {
        const eqPos = cookie.indexOf("=");
        const name = eqPos > -1 ? cookie.substr(0, eqPos) : cookie;
        document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
        document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" + window.location.hostname;
        document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=." + window.location.hostname;
      });
    }
    
    console.log('🗑️ All local data completely cleared');

    // Generate fresh parameters for login
    const state = this.generateRandomState();
    const nonce = this.generateRandomNonce();
    
    // 根据当前环境决定 redirect_uri
    const isDevMode = window.location.port === '3000';
    const redirectUri = isDevMode 
      ? 'http://localhost:3000/callback'  // Next.js 开发服务器
      : 'http://localhost/callback';      // IIS 生产服务器
    
    const params = new URLSearchParams();
    params.append('client_id', this.clientId);
    params.append('redirect_uri', redirectUri);
    params.append('response_type', 'token id_token');
    params.append('scope', 'openid email e1SystemAPI');
    params.append('state', state);
    params.append('nonce', nonce);
    // Force fresh login
    params.append('prompt', 'login');

    const loginUrl = `${this.authorityUrl}/connect/authorize?${params.toString()}`;
    console.log('🔄 Redirecting to fresh login:', loginUrl);
    
    // Use location.replace to prevent back button issues
    window.location.replace(loginUrl);
  }

  // Refresh token
  async refreshToken(): Promise<string | null> {
    const refreshToken = localStorage.getItem(this.storageKeys.refreshToken);
    if (!refreshToken) {
      return null;
    }

    try {
      const response = await fetch(`${this.authorityUrl}/connect/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: this.clientId,
          refresh_token: refreshToken,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to refresh token');
      }

      const tokenData = await response.json();
      localStorage.setItem(this.storageKeys.token, tokenData.access_token);
      
      if (tokenData.refresh_token) {
        localStorage.setItem(this.storageKeys.refreshToken, tokenData.refresh_token);
      }

      return tokenData.access_token;
    } catch (error) {
      console.error('Error refreshing token:', error);
      await this.logout();
      return null;
    }
  }

  // Check if user has specific role
  hasRole(role: string): boolean {
    const authState = this.getAuthState();
    return authState.user?.roles.includes(role) || false;
  }

  // Check if user has access to department
  hasDepartmentAccess(department: string): boolean {
    const authState = this.getAuthState();
    return authState.user?.departments.includes(department) || authState.user?.roles.includes('admin') || false;
  }

  // Check if we need to authenticate and redirect if necessary
  checkAuthenticationRequired(): boolean {
    const authState = this.getAuthState();
    if (!authState.isAuthenticated) {
      // Check if we're already on callback page to avoid infinite redirect
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/callback')) {
        console.log('Authentication required, redirecting to SSO...');
        this.login();
        return true;
      }
    }
    return false;
  }

  // Get user's accessible departments
  getAccessibleDepartments(allDepartments: string[]): string[] {
    const authState = this.getAuthState();
    if (!authState.user) return [];
    
    // Admin users can access all departments
    if (authState.user.roles.includes('admin') || authState.user.roles.includes('Administrator')) {
      return allDepartments;
    }
    
    // Filter based on user's department permissions
    return allDepartments.filter(dept => 
      authState.user?.departments.includes(dept) || 
      authState.user?.departments.includes(dept.toLowerCase())
    );
  }

  // Debug method to check authentication status
  debugAuthStatus(): void {
    const authState = this.getAuthState();
    console.log('=== Authentication Debug Info ===');
    console.log('Client ID:', this.clientId);
    console.log('Authority URL:', this.authorityUrl);
    console.log('Is Authenticated:', authState.isAuthenticated);
    console.log('User:', authState.user);
    console.log('Has Token:', !!authState.token);
    console.log('Token Valid:', authState.token ? this.isTokenValid(authState.token) : false);
    console.log('Local Storage Keys:', {
      token: !!localStorage.getItem(this.storageKeys.token),
      user: !!localStorage.getItem(this.storageKeys.user),
      refreshToken: !!localStorage.getItem(this.storageKeys.refreshToken),
      idToken: !!localStorage.getItem('id_token')
    });
    console.log('================================');
  }

  /**
   * 调试 IDS 配置信息
   */
  debugIDSConfig(): void {
    console.log('=== IDS Configuration Debug Info ===');
    console.log('Authority URL:', this.authorityUrl);
    console.log('Client ID:', this.clientId);
    console.log('Current IDS Config:', this.idsConfig);
    console.log('Config Promise Active:', !!this.configPromise);
    
    if (typeof window !== 'undefined') {
      const cachedConfig = localStorage.getItem(this.storageKeys.idsConfig);
      console.log('Cached Config:', cachedConfig ? JSON.parse(cachedConfig) : null);
    }
    
    console.log('Discovery URL:', `${this.authorityUrl}/.well-known/openid-configuration`);
    console.log('====================================');
  }

  // Future: Call backend API to get user permissions
  // This method can be called when you provide the permission query API
  async getUserPermissions(): Promise<any> {
    const authState = this.getAuthState();
    if (!authState.token) return null;

    // TODO: Replace with actual permission API endpoint
    // const response = await fetch(`${apiBase}/user/permissions`, {
    //   headers: {
    //     Authorization: `Bearer ${authState.token}`,
    //   },
    // });
    // return response.json();
    
    // For now, return user's current roles and departments
    return {
      roles: authState.user?.roles || [],
      departments: authState.user?.departments || [],
    };
  }

  // Enhanced error handling for IDS authentication
  handleAuthError(error: any, context: string = 'Authentication') {
    console.error(`${context} Error:`, error);
    
    // Common IDS authentication errors
    const errorMessages: { [key: string]: string } = {
      'unexpected error': 'IdsService WCF 服务连接失败。请检查后端服务是否正常运行。',
      'invalid_request': '请求参数无效。请检查 client_id 和重定向 URL 配置。',
      'unauthorized_client': '客户端未授权。请检查 IdentityServer 中的客户端配置。',
      'access_denied': '用户拒绝了授权请求。',
      'unsupported_response_type': '不支持的响应类型。请确认使用正确的 OAuth 流程。',
      'invalid_scope': '请求的权限范围无效。请检查 scope 配置。',
      'server_error': 'IdentityServer 内部错误。请联系系统管理员。',
      'temporarily_unavailable': 'IdentityServer 服务暂时不可用。请稍后重试。'
    };

    // Extract error from URL or response
    let errorType = 'unknown';
    let errorDescription = '';

    if (typeof error === 'string') {
      errorType = error.toLowerCase();
    } else if (error?.error) {
      errorType = error.error.toLowerCase();
      errorDescription = error.error_description || '';
    } else if (error?.message) {
      errorType = error.message.toLowerCase();
    }

    // Check for specific error patterns
    const detectedError = Object.keys(errorMessages).find(key => 
      errorType.includes(key) || errorDescription.toLowerCase().includes(key)
    );

    const friendlyMessage = detectedError 
      ? errorMessages[detectedError]
      : `认证过程中发生错误: ${errorDescription || errorType}`;

    console.error('Detailed Error Info:', {
      context,
      errorType,
      errorDescription,
      detectedError,
      friendlyMessage
    });

    return {
      type: detectedError || errorType,
      message: friendlyMessage,
      technical: errorDescription || errorType
    };
  }

  // Validate IDS configuration
  validateConfiguration() {
    const configData = {
      authority: config.SSO_AuthorityUrl,
      client_id: config.SSO_ClientId,
      redirect_uri: `${window.location.origin}/callback`,
      scope: 'openid email e1SystemAPI'
    };

    console.log('=== IDS Configuration Validation ===');
    
    const issues: string[] = [];
    
    if (!configData.authority) {
      issues.push('SSO_AuthorityUrl 未配置');
    } else if (!configData.authority.startsWith('http')) {
      issues.push('SSO_AuthorityUrl 必须是完整的 URL');
    }
    
    if (!configData.client_id) {
      issues.push('SSO_ClientId 未配置');
    }
    
    if (!configData.redirect_uri) {
      issues.push('redirect_uri 未配置');
    } else if (!configData.redirect_uri.startsWith('http')) {
      issues.push('redirect_uri 必须是完整的 URL');
    }
    
    if (!configData.scope) {
      issues.push('scope 未配置');
    } else if (!configData.scope.includes('openid')) {
      issues.push('scope 必须包含 openid');
    }

    console.log('Configuration:', configData);
    console.log('Issues found:', issues);
    console.log('===================================');

    return {
      isValid: issues.length === 0,
      issues,
      config: configData
    };
  }
}

export const idsService = new IdsService();
