// Configuration based on legacy 01_E1BI.UI config.js
export interface ClientConfig {
  SSO_ClientId: string;
  SSO_AuthorityUrl: string;
  ApiBase: string;
  TableauServer: string;
}

export interface AppConfig {
  CN: ClientConfig;
  COM: ClientConfig;
}

// Get configuration from environment variables
const getEnvConfig = (): ClientConfig => ({
  SSO_ClientId: process.env.NEXT_PUBLIC_SSO_CLIENT_ID || "e1bi",
  SSO_AuthorityUrl: process.env.NEXT_PUBLIC_SSO_AUTHORITY_URL || "https://bi.yingfu.cn/ids",
  ApiBase: process.env.NEXT_PUBLIC_API_BASE_URL || "https://bi.yingfu.cn/api",
  TableauServer: process.env.NEXT_PUBLIC_TABLEAU_SERVER || "https://tableau.yingfu.cn"
});

export const CLIENT_CONFIG: AppConfig = {
  CN: {
    SSO_ClientId: "e1bi",
    SSO_AuthorityUrl: "https://bi.yingfu.cn/ids",
    ApiBase: "https://bi.yingfu.cn/api",
    TableauServer: "https://tableau.yingfu.cn"
  },
  COM: {
    SSO_ClientId: "e1bi",
    SSO_AuthorityUrl: "https://bi.yingfu.cn/ids",
    ApiBase: "https://bi.yingfu.cn/api",
    TableauServer: "https://tableau.yingfu.cn"
  }
};

// Get current environment config
export const getCurrentConfig = (): ClientConfig => {
  // Use environment variables if available, otherwise fallback to static config
  if (typeof window !== 'undefined' || process.env.NEXT_PUBLIC_DEV_MODE === 'true') {
    return getEnvConfig();
  }
  
  const env = process.env.NODE_ENV === 'production' ? 'CN' : 'CN';
  return CLIENT_CONFIG[env];
};

export default getCurrentConfig();
