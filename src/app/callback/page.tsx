'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { idsService } from '@/services/idsService';
import { useApp } from '@/contexts/AppContext';
import Loader from '@/components/Loader';

export default function CallbackPage() {
  const router = useRouter();
  const { dispatch } = useApp();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        console.log('Processing authentication callback...');
        
        await idsService.handleImplicitCallback();
        
        // 更新 AppContext 的认证状态
        const authState = idsService.getAuthState();
        dispatch({ type: 'SET_AUTH', payload: authState });
        
        console.log('Authentication successful!');
        setStatus('success');
        
        // Get return URL from state parameter or default to home
        const hash = window.location.hash.substring(1);
        const params = new URLSearchParams(hash);
        const state = params.get('state');
        const returnUrl = state || '/';
        
        // 重定向到原始页面或主页
        setTimeout(() => {
          router.replace(returnUrl);
        }, 1000);
      } catch (error) {
        console.error('Authentication callback error:', error);
        setError(error instanceof Error ? error.message : 'Authentication failed');
        setStatus('error');
        
        // 5秒后重定向到首页
        setTimeout(() => {
          router.replace('/');
        }, 5000);
      }
    };

    // 检查是否有认证参数
    if (typeof window !== 'undefined' && (window.location.hash || window.location.search)) {
      handleCallback();
    } else {
      setError('No authentication parameters found');
      setStatus('error');
      setTimeout(() => {
        router.replace('/');
      }, 3000);
    }
  }, []); // 空依赖数组，只执行一次

  const getStatusMessage = () => {
    switch (status) {
      case 'loading':
        return 'Processing authentication...';
      case 'success':
        return 'Authentication successful! Redirecting...';
      case 'error':
        return 'Authentication failed';
      default:
        return 'Processing...';
    }
  };

  if (status === 'error') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-sm border border-red-200 max-w-md w-full">
          <div className="text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Authentication Failed</h2>
            <p className="text-sm text-gray-600 mb-4">{error}</p>
            <p className="text-xs text-gray-500">Redirecting to home page...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Loader isLoading={true}>
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-sm border border-gray-200">
          <div className="text-center">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              {status === 'success' ? (
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              )}
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              {getStatusMessage()}
            </h2>
            {status === 'success' && (
              <p className="text-sm text-gray-600">
                Welcome to E1BI Dashboard!
              </p>
            )}
          </div>
        </div>
      </div>
    </Loader>
  );
}