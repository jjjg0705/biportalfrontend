'use client';

import { useEffect, useState } from 'react';

interface LoaderProps {
  isLoading: boolean;
  children: React.ReactNode;
  loadingText?: string;
}

export default function Loader({ isLoading, children, loadingText = "Loading Bi Portal" }: LoaderProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (isLoading) {
      const interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 10;
        });
      }, 200);

      return () => clearInterval(interval);
    } else {
      setProgress(100);
    }
  }, [isLoading]);

  if (!isLoading) {
    return <>{children}</>;
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-20 flex items-center justify-center z-50">
      <div className="flex flex-col items-center space-y-4">
        {/* Spinning loader similar to legacy Pace loader */}
        <div className="relative w-10 h-10">
          <div className="absolute inset-0 border-4 border-white border-t-gray-400 rounded-full animate-spin"></div>
        </div>
        
        {/* Progress bar */}
        <div className="w-64 h-2 bg-gray-300 rounded-full overflow-hidden">
          <div 
            className="h-full bg-teal-500 transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        
        {/* Loading text */}
        <p className="text-white text-sm font-medium">
          {loadingText}... {Math.round(progress)}%
        </p>
      </div>
    </div>
  );
}
