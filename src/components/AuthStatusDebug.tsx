// Development component to show authentication status
'use client';

import { useApp } from '@/contexts/AppContext';
import { tableauAuthService } from '@/services/tableauAuthService';
import { useState, useEffect } from 'react';

export default function AuthStatusDebug() {
  const { state } = useApp();
  const [tableauSessionStats, setTableauSessionStats] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const updateStats = () => {
      const stats = tableauAuthService.getSessionStats();
      setTableauSessionStats(stats);
    };

    updateStats();
    const interval = setInterval(updateStats, 10000); // Update every 10 seconds

    return () => clearInterval(interval);
  }, []);

  // Only show in development mode
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Toggle button */}
      <button
        onClick={() => setIsVisible(!isVisible)}
        className="bg-blue-600 text-white px-3 py-2 rounded-full text-sm shadow-lg hover:bg-blue-700 mb-2"
      >
        🔍 Auth Status
      </button>

      {/* Status panel */}
      {isVisible && (
        <div className="bg-white border border-gray-300 rounded-lg shadow-lg p-4 w-80 max-h-96 overflow-auto">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-lg">认证状态</h3>
            <button
              onClick={() => setIsVisible(false)}
              className="text-gray-500 hover:text-gray-700"
            >
              ✕
            </button>
          </div>

          {/* IDS Authentication */}
          <div className="mb-4">
            <h4 className="font-semibold text-sm text-blue-600 mb-2">IDS 认证</h4>
            <div className="text-xs space-y-1">
              <div className="flex justify-between">
                <span>状态:</span>
                <span className={state.auth.isAuthenticated ? 'text-green-600' : 'text-red-600'}>
                  {state.auth.isAuthenticated ? '✅ 已认证' : '❌ 未认证'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>用户:</span>
                <span className="truncate ml-2">{state.auth.user?.username || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span>Token:</span>
                <span className={state.auth.token ? 'text-green-600' : 'text-red-600'}>
                  {state.auth.token ? '✅ 有效' : '❌ 无效'}
                </span>
              </div>
            </div>
          </div>

          {/* Tableau Authentication */}
          <div className="mb-4">
            <h4 className="font-semibold text-sm text-purple-600 mb-2">Tableau 认证</h4>
            <div className="text-xs space-y-1">
              <div className="flex justify-between">
                <span>状态:</span>
                <span className={state.tableauAuth?.isAuthenticated ? 'text-green-600' : 'text-red-600'}>
                  {state.tableauAuth?.isAuthenticated ? '✅ 已认证' : '❌ 未认证'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>会话有效:</span>
                <span className={tableauSessionStats?.isValid ? 'text-green-600' : 'text-red-600'}>
                  {tableauSessionStats?.isValid ? '✅ 有效' : '❌ 无效'}
                </span>
              </div>
            </div>
          </div>

          {/* Tableau Session Stats */}
          {tableauSessionStats && (
            <div className="mb-4">
              <h4 className="font-semibold text-sm text-green-600 mb-2">Tableau 会话统计</h4>
              <div className="text-xs space-y-1">
                <div className="flex justify-between">
                  <span>会话有效:</span>
                  <span className={tableauSessionStats.isValid ? 'text-green-600' : 'text-red-600'}>
                    {tableauSessionStats.isValid ? '✅ 有效' : '❌ 无效'}
                  </span>
                </div>
                {tableauSessionStats.establishedAt && (
                  <div className="flex justify-between">
                    <span>建立时间:</span>
                    <span className="truncate ml-2">
                      {new Date(tableauSessionStats.establishedAt).toLocaleTimeString()}
                    </span>
                  </div>
                )}
                {tableauSessionStats.timeUntilExpiry && (
                  <div className="flex justify-between">
                    <span>剩余时间:</span>
                    <span className="truncate ml-2">
                      {Math.floor(tableauSessionStats.timeUntilExpiry / (1000 * 60))} 分钟
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="space-y-2">
            <button
              onClick={() => {
                console.log('=== IDS Auth Debug ===');
                (window as any).authService?.debugAuthStatus();
                console.log('=== Tableau Auth Debug ===');
                (window as any).tableauAuthService?.debugAuthStatus();
              }}
              className="w-full bg-gray-500 text-white text-xs py-1 px-2 rounded hover:bg-gray-600"
            >
              打印调试信息到控制台
            </button>
            
            {state.auth.isAuthenticated && (
              <button
                onClick={async () => {
                  console.log('🔄 Refreshing Tableau session...');
                  const success = await tableauAuthService.refreshSession();
                  console.log('Refresh result:', success);
                }}
                className="w-full bg-purple-500 text-white text-xs py-1 px-2 rounded hover:bg-purple-600"
              >
                刷新 Tableau 会话
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}