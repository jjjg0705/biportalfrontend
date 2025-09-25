'use client';

import { useState, useEffect, useRef } from 'react';
import { ReportParameter } from '@/types/report';

interface FilterValues {
  [key: string]: string[] | string;
}

interface ReportFiltersProps {
  parameters: ReportParameter[];
  onFiltersChange: (filters: FilterValues) => void;
  onParameterChange?: (changedParameter: ReportParameter) => Promise<void>;
}

export default function ReportFilters({ parameters, onFiltersChange, onParameterChange }: ReportFiltersProps) {
  const [filterValues, setFilterValues] = useState<FilterValues>({});
  const [openDropdowns, setOpenDropdowns] = useState<{ [key: string]: boolean }>({});
  const dropdownRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});

  // Initialize filter values from default values
  useEffect(() => {
    const initialValues: FilterValues = {};
    parameters.forEach(param => {
      if (param.type === 'multiple') {
        // Handle multi-select parameters with special Tableau formatting
        let checkedFilters = param.checkedFilters || [];
        
        // Process special values for Tableau
        checkedFilters = checkedFilters.map(filter => {
          if (filter === '~~null~' || filter === 'null') {
            return ''; // Convert back to empty for UI display
          }
          return filter;
        });
        
        initialValues[param.name] = checkedFilters;
      } else {
        let defaultValue = param.defaultvalue || '';
        
        // Special handling for Fiscal Year with current_fy default
        if (param.name.toLowerCase().includes('fiscal') && defaultValue === 'current_fy') {
          defaultValue = 'FY 2025';
        }
        
        // Handle date parameters
        if (param.name.toLowerCase().includes('date') || param.name === 'date_string') {
          // Ensure date is in proper format
          if (defaultValue && defaultValue !== 'current_date') {
            const date = new Date(defaultValue);
            if (!isNaN(date.getTime())) {
              defaultValue = date.toISOString().split('T')[0];
            }
          } else if (defaultValue === 'current_date') {
            defaultValue = new Date().toISOString().split('T')[0];
          }
        }
        
        initialValues[param.name] = defaultValue;
      }
    });
    setFilterValues(initialValues);
    onFiltersChange(initialValues);
  }, [parameters, onFiltersChange]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      Object.keys(dropdownRefs.current).forEach(key => {
        if (dropdownRefs.current[key] && !dropdownRefs.current[key]?.contains(event.target as Node)) {
          setOpenDropdowns(prev => ({ ...prev, [key]: false }));
        }
      });
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleSingleChange = async (paramName: string, value: string) => {
    setFilterValues(prev => {
      const updated = { ...prev, [paramName]: value };
      onFiltersChange(updated);
      return updated;
    });

    // Trigger cascade update if callback is provided
    if (onParameterChange) {
      const changedParam = parameters.find(p => p.name === paramName);
      if (changedParam && changedParam.callback) {
        // Create updated parameter with new value
        const updatedParam = { ...changedParam, value: value };
        await onParameterChange(updatedParam);
      }
    }
  };

  const handleMultipleChange = async (paramName: string, value: string, checked: boolean) => {
    setFilterValues(prev => {
      const currentValues = (prev[paramName] as string[]) || [];
      const newValues = checked 
        ? [...currentValues, value]
        : currentValues.filter(v => v !== value);
      
      const updated = { ...prev, [paramName]: newValues };
      onFiltersChange(updated);
      return updated;
    });

    // Trigger cascade update if callback is provided
    if (onParameterChange) {
      const changedParam = parameters.find(p => p.name === paramName);
      if (changedParam && changedParam.callback) {
        const currentValues = (filterValues[paramName] as string[]) || [];
        const newValues = checked 
          ? [...currentValues, value]
          : currentValues.filter(v => v !== value);
        
        // Create updated parameter with new values
        const updatedParam = { ...changedParam, checkedFilters: newValues };
        await onParameterChange(updatedParam);
      }
    }
  };

  const handleSelectAll = (paramName: string, selectAll: boolean) => {
    const param = parameters.find(p => p.name === paramName);
    if (!param) return;

    setFilterValues(prev => {
      const updated = { 
        ...prev, 
        [paramName]: selectAll ? [...param.filters] : [] 
      };
      onFiltersChange(updated);
      return updated;
    });
  };

  const toggleDropdown = (paramName: string) => {
    setOpenDropdowns(prev => ({
      ...prev,
      [paramName]: !prev[paramName]
    }));
  };

  const getDisplayValue = (param: ReportParameter) => {
    if (param.type === 'multiple') {
      const selected = (filterValues[param.name] as string[]) || [];
      if (selected.length === 0 || selected.length === param.filters.length) {
        return 'All selected';
      } else if (selected.length === 1) {
        return selected[0];
      } else {
        return `${selected.length} selected`;
      }
    } else if (param.type === 'single') {
      const selected = filterValues[param.name] as string;
      // Special handling for Fiscal Year with current_fy default
      if (param.name.toLowerCase().includes('fiscal') && selected === 'current_fy') {
        return 'FY 2025';
      }
      return selected || 'All selected';
    } else {
      const selected = filterValues[param.name] as string;
      // Special handling for Fiscal Year with current_fy default in other types
      if (param.name.toLowerCase().includes('fiscal') && selected === 'current_fy') {
        return 'FY 2025';
      }
      return selected || 'All selected';
    }
  };

  // Sort parameters by display order
  const sortedParameters = [...parameters].sort((a, b) => a.displayorder - b.displayorder);

  return (
    <div className="space-y-2">
      {/* Grid layout for filters - 4 per row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
        {sortedParameters.map((param) => (
          <div key={param.name}>
            {param.type === 'multiple' && (
              <div 
                className="relative" 
                ref={el => { dropdownRefs.current[param.name] = el; }}
              >
                <button
                  type="button"
                  onClick={() => toggleDropdown(param.name)}
                  className="w-full h-8 bg-white border border-gray-300 rounded-md px-2 py-1 text-left text-xs shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 flex justify-between items-center"
                >
                  <span className="text-gray-600 font-medium">{param.displayname}</span>
                  <div className="flex items-center space-x-2">
                    <span className="truncate text-gray-900">{getDisplayValue(param)}</span>
                    <svg 
                      className={`w-3 h-3 transition-transform ${openDropdowns[param.name] ? 'rotate-180' : ''}`} 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>

                {openDropdowns[param.name] && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-40 overflow-auto">
                    {/* SELECT ALL / CLEAR ALL option */}
                    <div className="px-2 py-1 border-b border-gray-200 bg-gray-50">
                      <label className="flex items-center space-x-1 cursor-pointer">
                        <input
                          type="checkbox"
                          className="h-3 w-3 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                          checked={((filterValues[param.name] as string[]) || []).length === param.filters.length}
                          onChange={(e) => handleSelectAll(param.name, e.target.checked)}
                        />
                        <span className="text-xs font-medium text-gray-900">
                          {((filterValues[param.name] as string[]) || []).length === param.filters.length 
                            ? 'CLEAR ALL' 
                            : 'SELECT ALL'}
                        </span>
                      </label>
                    </div>

                    {/* Filter options */}
                    {param.filters.map((filter) => {
                      const isChecked = ((filterValues[param.name] as string[]) || []).includes(filter);
                      return (
                        <div key={filter} className="px-2 py-1 hover:bg-gray-50">
                          <label className="flex items-center space-x-1 cursor-pointer">
                            <input
                              type="checkbox"
                              className="h-3 w-3 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                              checked={isChecked}
                              onChange={(e) => handleMultipleChange(param.name, filter, e.target.checked)}
                            />
                            <span className="text-xs text-gray-700">{filter}</span>
                          </label>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {param.type === 'single' && (
              <div 
                className="relative" 
                ref={el => { dropdownRefs.current[param.name] = el; }}
              >
                <button
                  type="button"
                  onClick={() => toggleDropdown(param.name)}
                  className="w-full h-8 bg-white border border-gray-300 rounded-md px-2 py-1 text-left text-xs shadow-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 flex justify-between items-center"
                >
                  <span className="text-gray-600 font-medium">{param.displayname}</span>
                  <div className="flex items-center space-x-2">
                    <span className="truncate text-gray-900">{getDisplayValue(param)}</span>
                    <svg 
                      className={`w-3 h-3 transition-transform ${openDropdowns[param.name] ? 'rotate-180' : ''}`}
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </button>

                {openDropdowns[param.name] && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-40 overflow-auto">
                    {/* Single select options - no SELECT ALL */}
                    {param.filters.map((filter) => {
                      const isSelected = (filterValues[param.name] as string) === filter;
                      return (
                        <div 
                          key={filter} 
                          className="px-2 py-1 hover:bg-gray-50 cursor-pointer"
                          onClick={() => {
                            handleSingleChange(param.name, filter);
                            setOpenDropdowns(prev => ({ ...prev, [param.name]: false }));
                          }}
                        >
                          <div className="flex items-center space-x-1">
                            <div className={`w-2 h-2 rounded-full ${isSelected ? 'bg-blue-600' : 'bg-transparent'}`}></div>
                            <span className="text-xs text-gray-700">{filter}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {param.type === 'text' && (
              <div className="w-full h-8 bg-white border border-gray-300 rounded-md px-2 py-1 shadow-sm flex items-center justify-between">
                <span className="text-gray-600 font-medium text-xs">{param.displayname}</span>
                <input
                  type="text"
                  value={(filterValues[param.name] as string) || ''}
                  onChange={(e) => handleSingleChange(param.name, e.target.value)}
                  placeholder={`Enter ${param.displayname.toLowerCase()}...`}
                  className="border-0 outline-none text-xs bg-transparent text-gray-900 text-right flex-1"
                />
              </div>
            )}

            {param.type === 'date' && (
              <div className="w-full h-8 bg-white border border-gray-300 rounded-md px-2 py-1 shadow-sm flex items-center justify-between">
                <span className="text-gray-600 font-medium text-xs">{param.displayname}</span>
                <input
                  type="date"
                  value={(filterValues[param.name] as string) || ''}
                  onChange={(e) => handleSingleChange(param.name, e.target.value)}
                  className="border-0 outline-none text-xs bg-transparent text-gray-900"
                />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Apply Filters Button - positioned in bottom right (1/4 position) */}
      <div className="flex justify-end">
        <div className="w-1/4">
          <button
            type="button"
            onClick={() => onFiltersChange(filterValues)}
            className="w-full bg-blue-600 text-white text-xs font-medium py-1 px-3 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
}