'use client';

import { useEffect, useRef, useState } from 'react';

interface TableauEmbedProps {
  url: string;
  filters?: Record<string, any>;
  width?: string;
  height?: string;
  className?: string;
}

export default function TableauEmbed({
  url,
  filters = {},
  width = '100%',
  height = '600px',
  className = ''
}: TableauEmbedProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!url) return;
    const urlObj = new URL(url);

    // add fixed parameters for Tableau embedding
    const baseParams: Record<string, string> = {
      ':embed': 'y',
      ':showVizHome': 'n',
      ':toolbar': 'n',
      'usePublishedSize': 'true',
    };
    
    // add dynamic filters from props
    // const testFilters: Record<string, string> = {
    //   'Year': 'FY 2025',
    //   'program_group': 'Elective ExamPreparation'
    // };

    // 手动构建参数字符串，避免编码 Tableau 的特殊参数
    const buildParamString = (params: Record<string, string>): string => {
      return Object.entries(params)
        .map(([key, value]) => {
          // 对值进行编码，但保持键的原始格式
          const encodedValue = encodeURIComponent(value);
          return `${key}=${encodedValue}`;
        })
        .join('&');
    };

    // 构建完整的参数字符串
    // const allParams = { ...baseParams, ...testFilters };
    const allParams = baseParams;
    const paramString = buildParamString(allParams);

    // 设置完整的 URL
    const finalUrl = `${urlObj.origin}${urlObj.pathname}?${paramString}`;
    console.log('🔧 Final Tableau URL:', finalUrl);
    // Object.entries(testFilters).forEach(([key, value]) => {
    //   urlObj.searchParams.set(key, value);
    //   console.log(`🔧 Applied test filter: ${key} → ${value}`);
    // });
    // const finalUrl = urlObj.toString();

    if (iframeRef.current) {
      iframeRef.current.src = finalUrl;
    }

    console.log('🎯 Final Tableau URL:', finalUrl);
  }, [url]);

  return (
    <div className={`relative ${className}`} style={{ width, height }}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-50 border border-gray-200 rounded-lg">
          <div className="text-center">
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-gray-200 border-t-blue-500 mx-auto mb-4"></div>
            <p className="text-base font-medium text-gray-700">加载 Tableau 报表中...</p>
          </div>
        </div>
      )}

      <iframe
        ref={iframeRef}
        title="Tableau Dashboard"
        width="100%"
        height="100%"
        style={{ border: 'none' }}
        onLoad={() => setIsLoading(false)}
      />
    </div>
  );
}