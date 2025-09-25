import config from '@/config';
import { ReportParametersResponse, ReportParameter } from '@/types/report';

// Centralized color configuration for categories
export const getCategoryStyle = (categoryName: string): { 
  color: string; 
  bgColor: string; 
  hexColor: string; 
  tailwindClass: string;
} => {
  // Normalize category name for consistent matching
  const normalizedName = categoryName.toLowerCase();
  
  // Fixed colors for specific categories to match getDepartmentStyle design
  const fixedStyles: { [key: string]: { color: string; bgColor: string; hexColor: string; tailwindClass: string } } = {
    'executive': { color: 'text-white', bgColor: 'bg-teal-500', hexColor: '#1EBCC5', tailwindClass: 'bg-teal-500' },
    'standard': { color: 'text-white', bgColor: 'bg-teal-500', hexColor: '#1EBCC5', tailwindClass: 'bg-teal-500' },
    'production': { color: 'text-white', bgColor: 'bg-emerald-500', hexColor: '#54C0AB', tailwindClass: 'bg-emerald-500' },
    'marketing': { color: 'text-white', bgColor: 'bg-lime-500', hexColor: '#B7CA33', tailwindClass: 'bg-lime-500' },
    'sales': { color: 'text-white', bgColor: 'bg-red-500', hexColor: '#F16B6A', tailwindClass: 'bg-red-500' },
    'tmk': { color: 'text-white', bgColor: 'bg-yellow-500', hexColor: '#FFC646', tailwindClass: 'bg-yellow-500' },
  };

  // Return fixed style if it exists
  if (fixedStyles[normalizedName]) {
    return fixedStyles[normalizedName];
  }

  // Generate dynamic colors for other categories
  const dynamicStyles = [
    { color: 'text-white', bgColor: 'bg-purple-500', hexColor: '#8B5CF6', tailwindClass: 'bg-purple-500' },
    { color: 'text-white', bgColor: 'bg-green-500', hexColor: '#10B981', tailwindClass: 'bg-green-500' },
    { color: 'text-white', bgColor: 'bg-pink-500', hexColor: '#EC4899', tailwindClass: 'bg-pink-500' },
    { color: 'text-white', bgColor: 'bg-indigo-500', hexColor: '#6366F1', tailwindClass: 'bg-indigo-500' },
    { color: 'text-white', bgColor: 'bg-gray-500', hexColor: '#6B7280', tailwindClass: 'bg-gray-500' }
  ];
  
  // Simple hash function to get consistent style for each category
  let hash = 0;
  for (let i = 0; i < categoryName.length; i++) {
    const char = categoryName.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  
  const styleIndex = Math.abs(hash) % dynamicStyles.length;
  return dynamicStyles[styleIndex];
};

export interface Report {
  ReportId: number;
  ReportName: string;
  ReportPath: string;
  ReportType: string;
  ReportOwner: string;
  UserName: string;
  ClearUserName: string;
  Description: string;
  CategoryId: number;
  CategoryName: string;
  DisplayOrder: number;
  IsReport: boolean;
  Mode: string;
  UseFilter: string;
  DownloadForbidden: any;
}

export interface Category {
  CategoryId: number;
  CategoryName: string;
  UniqueCategoryName: string;
  DisplayOrder?: number;
}

export interface DashboardGroup {
  Category: Category;
  Reports: Report[];
  IsHidden: boolean;
}

export interface UpdateInfo {
  Type: string;
  Country: string;
  FullUpdateTime: string;
  UpdateDate: string;
  UpdateTime: string;
}

export interface AuthResponse {
  NeedLogin: boolean;
  OdinPlus: any[];
  Custom: DashboardGroup[];
  Omni: DashboardGroup[];
  UpdateDate: UpdateInfo[];
  Jwt: string;
}

// Legacy interfaces for compatibility
export interface DashboardData {
  id: string;
  title: string;
  description: string;
  type: string;
  department: string;
  lastUpdated: string;
  url: string;
  status: 'active' | 'inactive' | 'maintenance';
}

export interface CategoryData {
  id: string;
  name: string;
  dashboardCount: number;
  lastUpdated: string;
  color: string;
  bgColor: string;
}

export class DataService {
  private authDataCache: AuthResponse | null = null;
  private isLoadingAuth: boolean = false;
  private loadingAuthPromise: Promise<AuthResponse> | null = null;

  private async fetchWithAuth(endpoint: string, options?: RequestInit): Promise<Response> {
    const url = `${config.ApiBase}${endpoint}`;
    
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    const token = localStorage.getItem('access_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    console.log('Fetching from API:', url, options?.method || 'GET');
    
    const response = await fetch(url, {
      method: 'GET',
      ...options,
      headers: {
        ...headers,
        ...options?.headers,
      },
    });

    // Handle 401 Unauthorized - token expired or invalid
    if (response.status === 401) {
      console.warn('API request returned 401 Unauthorized - clearing cache and triggering re-authentication');
      this.clearCache();
      // Don't import authService here to avoid circular dependency
      // The component layer should handle authentication errors
      throw new Error('Authentication required');
    }

    return response;
  }

  private async fetchAuthData(): Promise<AuthResponse> {
    try {
      const response = await this.fetchWithAuth('/api/auth');
      
      if (!response.ok) {
        throw new Error(`Failed to fetch auth data: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Auth data received:', data);
      return data;
    } catch (error) {
      console.error('Error fetching auth data:', error);
      throw error;
    }
  }


  // Fetch authentication and user permission data from the API
  async getAuthData(): Promise<AuthResponse> {
    // Return cached data if available
    if (this.authDataCache) {
      console.log('Returning cached auth data');
      return this.authDataCache;
    }

    // If already loading, return the existing promise
    if (this.isLoadingAuth && this.loadingAuthPromise) {
      console.log('Auth data is already loading, waiting for existing request');
      return this.loadingAuthPromise;
    }

    // Start loading
    this.isLoadingAuth = true;
    this.loadingAuthPromise = this.fetchAuthData();

    try {
      const data = await this.loadingAuthPromise;
      this.authDataCache = data;
      return data;
    } finally {
      this.isLoadingAuth = false;
      this.loadingAuthPromise = null;
    }
  }

  // Clear the cache to force fresh data on next request
  clearCache(): void {
    console.log('Clearing auth data cache');
    this.authDataCache = null;
    this.isLoadingAuth = false;
    this.loadingAuthPromise = null;
  }

  // Get Tableau visualization URL with authentication
  async getTableauVizUrl(reportPath: string): Promise<any> {
    try {
      // URL encode the path parameter
      const encodedPath = encodeURIComponent(reportPath);
      const response = await this.fetchWithAuth(`/api/viz?path=${encodedPath}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch Tableau URL: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Tableau viz URL received:', data);
      return data;
    } catch (error) {
      console.error('Error fetching Tableau viz URL:', error);
      throw error;
    }
  }

  // Get report parameters for a specific report path
  async getReportParameters(reportPath: string): Promise<ReportParametersResponse> {
    try {
      // URL encode the path parameter
      const encodedPath = encodeURIComponent(reportPath);
      const response = await this.fetchWithAuth(`/api/para?path=${encodedPath}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch report parameters: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Report parameters received:', data);
      return data;
    } catch (error) {
      console.error('Error fetching report parameters:', error);
      throw error;
    }
  }

  // Update report parameters when a parameter changes (cascading filters)
  async updateReportParameters(
    reportPath: string, 
    changedParameter: ReportParameter, 
    allParameters: ReportParameter[]
  ): Promise<ReportParametersResponse> {
    try {
      const requestBody = {
        Path: reportPath,
        ChangedParameter: changedParameter,
        ParameterList: allParameters
      };

      const response = await this.fetchWithAuth('/api/para', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });
      
      if (!response.ok) {
        throw new Error(`Failed to update report parameters: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Updated report parameters received:', data);
      return data;
    } catch (error) {
      console.error('Error updating report parameters:', error);
      throw error;
    }
  }

  // Convert API data to dashboard format
  private convertReportToDashboard(report: Report, categoryName: string): DashboardData {
    return {
      id: report.ReportId.toString(),
      title: report.ReportName,
      description: report.Description,
      type: report.ReportType.toLowerCase(),
      department: categoryName, // Use the actual category name from API
      lastUpdated: new Date().toISOString(),
      url: `/report/${encodeURIComponent(report.ReportPath)}?name=${encodeURIComponent(report.ReportName)}&category=${encodeURIComponent(categoryName)}`,
      status: 'active'
    };
  }

  async getDashboards(department?: string): Promise<DashboardData[]> {
    const authData = await this.getAuthData();
    
    // Combine both Omni and Custom dashboards
    const allGroups = [...authData.Omni, ...authData.Custom];
    const allDashboards: DashboardData[] = [];
    
    for (const group of allGroups) {
      if (!group.IsHidden) {
        for (const report of group.Reports) {
          const dashboard = this.convertReportToDashboard(report, group.Category.CategoryName);
          allDashboards.push(dashboard);
        }
      }
    }
    
    // Filter by department if specified
    if (department) {
      return allDashboards.filter(d => d.department === department);
    }
    
    return allDashboards;
  }

  async getCategories(): Promise<CategoryData[]> {
    const authData = await this.getAuthData();
    
    // Extract unique categories from API data
    const categoryMap = new Map<string, { count: number; lastUpdated: string }>();
    
    // Process Omni and Custom groups
    const allGroups = [...authData.Omni, ...authData.Custom];
    
    for (const group of allGroups) {
      if (!group.IsHidden) {
        const categoryName = group.Category.CategoryName;
        const current = categoryMap.get(categoryName) || { count: 0, lastUpdated: new Date().toISOString() };
        categoryMap.set(categoryName, {
          count: current.count + group.Reports.length,
          lastUpdated: current.lastUpdated
        });
      }
    }
    
    // Convert to CategoryData format with dynamic colors
    const categories: CategoryData[] = [];
    
    for (const [categoryName, data] of categoryMap) {
      const colorInfo = getCategoryStyle(categoryName);
      categories.push({
        id: categoryName.toLowerCase().replace(/\s+/g, '-'),
        name: categoryName,
        dashboardCount: data.count,
        lastUpdated: data.lastUpdated,
        color: colorInfo.color,
        bgColor: colorInfo.bgColor
      });
    }
    
    // Sort by category name
    return categories.sort((a, b) => a.name.localeCompare(b.name));
  }
}

export const dataService = new DataService();
