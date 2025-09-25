'use client';

import Header from '@/components/Header';
import DashboardContent from '@/components/DashboardContent';
import Loader from '@/components/Loader';
import { useApp } from '@/contexts/AppContext';

export default function Home() {
  const { state } = useApp();
  const { auth, isLoading, error } = state;

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-sm border border-red-200">
          <div className="text-red-600 text-center">
            <h2 className="text-xl font-semibold mb-2">Error Loading BI Portal</h2>
            <p className="text-sm">{error}</p>
            <button 
              onClick={() => window.location.reload()} 
              className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!auth.isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <Loader isLoading={isLoading} loadingText="Loading BI Portal">
      <div className="min-h-screen bg-gray-50">
        <Header />
        <main>
          <DashboardContent />
        </main>
      </div>
    </Loader>
  );
}
