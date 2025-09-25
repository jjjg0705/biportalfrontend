'use client';

import { DashboardCard } from '@/types/dashboard';
import { useRouter } from 'next/navigation';

interface DashboardCardProps {
  card: DashboardCard;
  categoryColor?: string;
  reportPath?: string;
  categoryName?: string;
}

export default function DashboardCardComponent({ card, categoryColor, reportPath, categoryName }: DashboardCardProps) {
  const router = useRouter();

  const handleCardClick = () => {
    if (reportPath) {
      // Navigate to report page with the report path and name
      // Use path segments instead of manual encoding
      const pathSegments = reportPath.split('/');
      const queryParams = new URLSearchParams({
        name: card.title,
        ...(categoryName && { category: categoryName })
      });
      router.push(`/report/${pathSegments.join('/')}?${queryParams.toString()}`);
    } else {
      console.log('Opening dashboard:', card.id);
    }
  };

  const handleTitleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (reportPath) {
      const pathSegments = reportPath.split('/');
      const queryParams = new URLSearchParams({
        name: card.title,
        ...(categoryName && { category: categoryName })
      });
      router.push(`/report/${pathSegments.join('/')}?${queryParams.toString()}`);
    }
  };

  const renderDescription = (description: string) => {
    // 匹配 <a href="...">Data Dictionary</a>
  const match = description.match(/<a[^>]*href="([^"]+)"[^>]*>Data Dictionary<\/a>/i);
    if (match) {
      const [fullMatch, url] = match;
      const [before, after] = description.split(fullMatch);
      return (
        <>
          {before}
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-800 underline font-medium"
            onClick={e => e.stopPropagation()}
          >
            Data Dictionary
          </a>
          {after}
        </>
      );
    }
    return description;
  };

  return (
    <div 
      className="bg-white border border-gray-200 rounded-lg overflow-hidden cursor-pointer hover:shadow-md transition-shadow"
      onClick={handleCardClick}
    >
      {/* Card Header */}
      <div 
        className="text-white p-3 min-h-[48px] flex items-center relative"
        style={{ backgroundColor: '#456981' }}
      >
        {/* Left Color Bar - only for header */}
        {categoryColor && (
          <div 
            className="absolute left-0 top-0 w-2 h-full"
            style={{ backgroundColor: categoryColor }}
          ></div>
        )}
        <h4 
          className="font-medium text-base text-white ml-2 hover:underline cursor-pointer"
          onClick={handleTitleClick}
          title="Click to view report"
        >
          {card.title}
        </h4>
      </div>
      
      {/* Card Content */}
      <div className="p-4">
        <p className="text-gray-700 text-sm leading-relaxed">
          {renderDescription(card.description)}
        </p>
      </div>
    </div>
  );
}