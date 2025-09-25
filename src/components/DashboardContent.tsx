'use client';

import { useApp } from '@/contexts/AppContext';
import DashboardCardComponent from '@/components/DashboardCardComponent';
import { DashboardCard } from '@/types/dashboard';
import { useEffect, useState, useCallback, useRef } from 'react';
import { dataService, getCategoryStyle } from '@/services/dataService';
import { idsService } from '@/services/idsService';
import { ReportsIcon } from '@/components/icons/ReportsIcon';
import { ChartsIcon_W } from '@/components/icons/ChartsIcon_W';
import { ChartsIcon_B } from '@/components/icons/ChartsIcon_B';
import type { Report, AuthResponse, DashboardGroup } from '@/services/dataService';

export default function DashboardContent() {
  const { state } = useApp();
  const [activeTab, setActiveTab] = useState<'OMNI' | 'Self-Service'>('OMNI');
  const [apiData, setApiData] = useState<AuthResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const hasLoadedData = useRef(false);

  // Load API data
  const loadApiData = useCallback(async () => {
    if (hasLoadedData.current || !state.auth.isAuthenticated) return;
    
    try {
      hasLoadedData.current = true;
      setIsLoading(true);
      setError(null);
      
      console.log('Loading API data...');
      
      // First ensure Tableau authentication is completed
      console.log('Ensuring Tableau authentication...');
      const tableauAuthSuccess = await idsService.ensureTableauAuth();
      
      if (!tableauAuthSuccess) {
        console.warn('Tableau authentication failed, continuing with data load...');
      }
      
      // Load the dashboard data first
      console.log('Loading dashboard data...');
      const data = await dataService.getAuthData();
      setApiData(data);
      console.log('Dashboard data loaded successfully');
      
      // Test Tableau access and establish trusted authentication session
      console.log('Testing Tableau access and establishing trusted session...');
      try {
        const isTableauAccessible = await idsService.testTableauConnectivity();
        
        if (isTableauAccessible) {
          console.log('✅ Tableau trusted authentication established');
        } else {
          console.warn('⚠️ Tableau trusted authentication could not be established, but individual dashboards may still work');
        }
      } catch (tableauError) {
        console.warn('⚠️ Tableau connectivity test error:', tableauError);
        // 不阻止数据显示，只是记录警告
      }
    } catch (err) {
      hasLoadedData.current = false;
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
      console.error('Error loading API data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []); // Remove dependency to prevent unnecessary re-creation

  useEffect(() => {
    if (state.auth.isAuthenticated && !hasLoadedData.current) {
      loadApiData();
    }
  }, [state.auth.isAuthenticated]); // Remove loadApiData from dependencies

  // Update selected categories when tab changes
  useEffect(() => {
    if (apiData) {
      const currentGroups = activeTab === 'OMNI' ? apiData.Omni : apiData.Custom;
      const categoryNames = currentGroups
        .filter((group: DashboardGroup) => !group.IsHidden)
        .map((group: DashboardGroup) => group.Category.CategoryName);
      setSelectedCategories(new Set(categoryNames));
    }
  }, [activeTab, apiData]);

  // Convert Report to DashboardCard for compatibility
  const convertReportToCard = (report: Report): DashboardCard => ({
    id: report.ReportId.toString(),
    title: report.ReportName,
    description: report.Description || 'No description available',
    linkText: 'View Report',
    category: report.CategoryName || 'Other'
  });

  // Toggle category selection
  const toggleCategory = (categoryName: string) => {
    const newSelected = new Set(selectedCategories);
    if (newSelected.has(categoryName)) {
      newSelected.delete(categoryName);
    } else {
      newSelected.add(categoryName);
    }
    setSelectedCategories(newSelected);
  };

  // Scroll to category section
  const scrollToCategory = (categoryName: string) => {
    const element = document.getElementById(`category-${categoryName.toLowerCase().replace(/\s+/g, '-')}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (!state.auth.isAuthenticated) {
    return (
      <div className="w-full px-4 py-6">
        <div className="text-center py-12">
          <p className="text-gray-500">Please log in to view the dashboard.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="w-full px-4 py-6">
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
          <p className="text-gray-500 mt-4">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full px-4 py-6">
        <div className="text-center py-12">
          <p className="text-red-500">Error: {error}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!apiData) {
    return (
      <div className="w-full px-4 py-6">
        <div className="text-center py-12">
          <p className="text-gray-500">No dashboard data available.</p>
        </div>
      </div>
    );
  }

  // Get current dashboard groups based on active tab
  const currentGroups = activeTab === 'OMNI' ? apiData.Omni : apiData.Custom;
  const visibleGroups = currentGroups.filter((group: DashboardGroup) => 
    !group.IsHidden && selectedCategories.has(group.Category.CategoryName)
  );

  return (
    <div className="w-full px-4 py-6">
      {/* Navigation Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex space-x-8">
          <button 
            onClick={() => setActiveTab('OMNI')}
            className={`border-b-2 py-2 px-1 font-medium text-sm ${
              activeTab === 'OMNI' 
                ? 'border-blue-500 text-blue-600' 
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            OMNI
          </button>
          <button 
            onClick={() => setActiveTab('Self-Service')}
            className={`border-b-2 py-2 px-1 font-medium text-sm ${
              activeTab === 'Self-Service' 
                ? 'border-blue-500 text-blue-600' 
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Self-Service
          </button>
        </nav>
      </div>

      {/* Reports Section */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-medium text-gray-900 flex items-center">
            <ReportsIcon className="w-5 h-5 mr-2 text-gray-600" />
            REPORTS
          </h2>
          <div className="text-sm text-gray-500">
            {apiData.UpdateDate && apiData.UpdateDate.length > 0 
              ? `Last Update: ${apiData.UpdateDate[0]?.FullUpdateTime || 'Unknown'}`
              : 'LastUpdateTime'
            }
          </div>
        </div>

        {/* Category Filter Buttons */}
        {currentGroups.length > 0 && (
          <div className="flex flex-wrap justify-start gap-4 mb-8">
            {currentGroups
              .filter((group: DashboardGroup) => !group.IsHidden)
              .map((group: DashboardGroup) => {
                const style = getCategoryStyle(group.Category.CategoryName);
                const isSelected = selectedCategories.has(group.Category.CategoryName);
                
                return (
                  <div key={group.Category.CategoryId} className="flex">
                    <button
                      onClick={() => scrollToCategory(group.Category.CategoryName)}
                      className={`px-6 py-3 text-base font-medium text-white ${isSelected ? 'opacity-100' : 'opacity-50 hover:opacity-75'} 
                      flex items-center justify-start w-40`}
                      style={{ backgroundColor: style.hexColor }}
                    >
                      <ChartsIcon_W className="w-5 h-5 mr-2" />
                      <span className="truncate">{group.Category.CategoryName}</span>
                    </button>
                    <button
                      onClick={() => toggleCategory(group.Category.CategoryName)}
                      className="bg-gray-300 px-3 py-3 flex items-center justify-center w-12 hover:bg-gray-400 transition-colors"
                    >
                      <span className="text-gray-600 text-base">{isSelected ? '👁' : '👁‍🗨'}</span>
                    </button>
                  </div>
                );
              })}
          </div>
        )}

        {/* Dashboard Groups */}
        {visibleGroups.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">
              {currentGroups.length === 0 
                ? `No ${activeTab === 'OMNI' ? 'OMNI' : 'Self-Service'} dashboards available.`
                : 'No categories selected. Click on category buttons above to show dashboards.'
              }
            </p>
          </div>
        ) : (
          visibleGroups.map((group: DashboardGroup) => {
            const style = getCategoryStyle(group.Category.CategoryName);
            
            return (
              <div key={group.Category.CategoryId} className="mb-8">
                <h3 
                  id={`category-${group.Category.CategoryName.toLowerCase().replace(/\s+/g, '-')}`}
                  className="text-lg font-medium text-gray-900 mb-4 flex items-center"
                >
                  <ChartsIcon_B className="w-5 h-5 mr-2" />
                  {group.Category.CategoryName}
                  <span className="ml-2 text-sm text-gray-500">({group.Reports.length})</span>
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
                  {group.Reports.map((report: Report) => (
                    <DashboardCardComponent 
                      key={report.ReportId} 
                      card={convertReportToCard(report)} 
                      categoryColor={style.hexColor}
                      reportPath={report.ReportPath}
                      categoryName={group.Category.CategoryName}
                    />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}