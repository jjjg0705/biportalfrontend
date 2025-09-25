'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useEffect, useState, use, useCallback } from 'react';
import { dataService } from '@/services/dataService';
import { ReportParametersResponse, ReportParameter } from '@/types/report';
import { useApp } from '@/contexts/AppContext';
import ReportFilters from '@/components/ReportFilters';
import TableauEmbed from '@/components/TableauEmbed';
import Loader from '@/components/Loader';
import Header from '@/components/Header';
import { useRouter } from 'next/navigation';
import config from '@/config';

interface ReportPageProps {
  params: Promise<{
    path: string[];
  }>;
}

export default function ReportPage({ params }: ReportPageProps) {
  const { state } = useApp();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [reportParams, setReportParams] = useState<ReportParametersResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFilters, setActiveFilters] = useState<Record<string, string[] | string>>({});
  
  // Memoize the filters change handler to prevent infinite re-renders
  const handleFiltersChange = useCallback((filters: Record<string, string[] | string>) => {
    console.log('Filters changed:', filters);
    setActiveFilters(filters);
  }, []);
  
  // Unwrap the params Promise using React.use()
  const resolvedParams = use(params);
  
  // Reconstruct the report path from URL params
  // Decode each path segment to handle URL encoding properly
  const reportPath = resolvedParams.path.map(segment => decodeURIComponent(segment)).join('/');
  const reportName = searchParams.get('name') || 'Report';
  const categoryName = searchParams.get('category') || 'Standard';

  // Handle parameter cascade updates
  const handleParameterChange = useCallback(async (changedParameter: ReportParameter) => {
    if (!reportParams) return;
    
    try {
      console.log('Parameter changed, updating cascade:', changedParameter);
      const updatedParams = await dataService.updateReportParameters(
        reportPath,
        changedParameter,
        reportParams.parameterData
      );
      
      setReportParams(updatedParams);
      console.log('Parameters updated successfully:', updatedParams);
    } catch (error) {
      console.error('Error updating parameters:', error);
      // Don't show error to user for cascade updates, just log it
    }
  }, [reportPath, reportParams]);

  useEffect(() => {
    const loadReportParameters = async () => {
      if (!state.auth.isAuthenticated) {
        return;
      }

      try {
        setIsLoading(true);
        setError(null);
        console.log('Loading report parameters for path:', reportPath);
        
        const data = await dataService.getReportParameters(reportPath);
        setReportParams(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load report parameters');
        console.error('Error loading report parameters:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadReportParameters();
  }, [reportPath, state.auth.isAuthenticated]);

  if (!state.auth.isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Authentication Required</h2>
          <p className="text-gray-600">Please login to view this report.</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <Loader isLoading={true} loadingText="Loading Dashboard">
        <div>Loading report parameters...</div>
      </Loader>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-2">Error Loading Report</h2>
          <p className="text-gray-600">{error}</p>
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

  if (!reportParams || reportParams.HasError) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-2">Report Not Found</h2>
          <p className="text-gray-600">The requested report could not be loaded.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      
      {/* Report Navigation Bar */}
      <div className="bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-3 space-y-2">
            {/* Back Button */}
            <div>
              <button
                onClick={() => router.push('/')}
                className="inline-flex items-center px-3 py-1 text-xs font-medium text-white bg-[#456981] rounded-md hover:bg-[#3a5a73] focus:outline-none focus:ring-2 focus:ring-[#456981] focus:ring-offset-2"
              >
                <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to Portal
              </button>
            </div>
            
            {/* Report Name */}
            <div>
              <h1 className="text-2xl font-thin text-gray-700 tracking-wide">{reportName}</h1>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {/* Filters Section */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="p-3">
            <h2 className="text-base font-medium text-gray-900 mb-3">Filters</h2>
            <ReportFilters 
              parameters={reportParams.parameterData}
              onFiltersChange={handleFiltersChange}
              onParameterChange={handleParameterChange}
            />
          </div>
        </div>

        {/* Report Content */}
        <div className="bg-white rounded-lg shadow">
          {/* Tableau Embed */}
          <TableauEmbed
            url={`${config.TableauServer}/${reportPath}`}
            height="800px"
            className="rounded-lg"
          />
        </div>
      </div>
    </div>
  );
}