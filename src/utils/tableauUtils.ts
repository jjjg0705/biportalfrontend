// Tableau utility functions for handling trusted authentication and embedding

export interface TableauUrlInfo {
  isValid: boolean;
  fullUrl: string;
  baseUrl: string;
  trustedPath: string;
  error?: string;
}

/**
 * Parses a Tableau trusted URL to extract ticket and view path
 * Expected format: /trusted/{ticket}/{view_path} or {ticket}/{view_path}
 */
export function parseTableauTrustedUrl(trustedUrl: string): {
  isValid: boolean;
  ticket?: string;
  viewPath?: string;
  fullPath?: string;
  error?: string;
} {
  try {
    if (!trustedUrl || typeof trustedUrl !== 'string') {
      return { isValid: false, error: 'Trusted URL is required and must be a string' };
    }

    // Remove leading slash if present
    let cleanUrl = trustedUrl.startsWith('/') ? trustedUrl.substring(1) : trustedUrl;
    
    // Remove 'trusted/' prefix if present
    if (cleanUrl.startsWith('trusted/')) {
      cleanUrl = cleanUrl.substring(8); // Remove 'trusted/'
    }

    // Now we should have: {ticket}/{view_path}
    const parts = cleanUrl.split('/');
    
    if (parts.length < 2) {
      return { 
        isValid: false, 
        error: 'Invalid trusted URL format. Expected: {ticket}/{view_path}' 
      };
    }

    const ticket = parts[0];
    const viewPath = parts.slice(1).join('/'); // Join remaining parts in case view path has slashes

    if (!ticket || !viewPath) {
      return { 
        isValid: false, 
        error: 'Ticket and view path are required' 
      };
    }

    return {
      isValid: true,
      ticket,
      viewPath,
      fullPath: `/trusted/${ticket}/${viewPath}`
    };
  } catch (error) {
    return {
      isValid: false,
      error: `Error parsing trusted URL: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Validates and constructs a full Tableau URL from base URL and trusted path
 * Handles the format: https://tableau.yingfu.cn/trusted/{ticket}/{view_path}
 */
export function constructTableauUrl(baseUrl: string, trustedPath: string): TableauUrlInfo {
  try {
    // Validate base URL
    if (!baseUrl || typeof baseUrl !== 'string') {
      return {
        isValid: false,
        fullUrl: '',
        baseUrl: '',
        trustedPath: '',
        error: 'Base URL is required and must be a string'
      };
    }

    // Validate trusted path
    if (!trustedPath || typeof trustedPath !== 'string') {
      return {
        isValid: false,
        fullUrl: '',
        baseUrl,
        trustedPath: '',
        error: 'Trusted path is required and must be a string'
      };
    }

    // Clean base URL - remove trailing slash
    const cleanBaseUrl = baseUrl.replace(/\/$/, '');
    
    // Handle trusted path - it may already include /trusted/ or just be a ticket/path
    let cleanTrustedPath = trustedPath;
    
    // If trustedPath doesn't start with /trusted/, we need to construct it properly
    // Expected format: /trusted/{ticket}/{view_path}
    if (!trustedPath.startsWith('/trusted/')) {
      // If it starts with /, assume it's already a full path
      if (trustedPath.startsWith('/')) {
        cleanTrustedPath = trustedPath;
      } else {
        // If it doesn't start with /, it might be just the ticket/view part
        cleanTrustedPath = `/trusted/${trustedPath}`;
      }
    }
    
    const fullUrl = `${cleanBaseUrl}${cleanTrustedPath}`;

    // Validate the constructed URL
    try {
      new URL(fullUrl);
    } catch (urlError) {
      return {
        isValid: false,
        fullUrl,
        baseUrl: cleanBaseUrl,
        trustedPath: cleanTrustedPath,
        error: `Invalid URL constructed: ${fullUrl}`
      };
    }

    return {
      isValid: true,
      fullUrl,
      baseUrl: cleanBaseUrl,
      trustedPath: cleanTrustedPath
    };
  } catch (error) {
    return {
      isValid: false,
      fullUrl: '',
      baseUrl: '',
      trustedPath: '',
      error: `Error constructing URL: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Validates a Tableau trusted URL response
 */
export function validateTableauResponse(data: any): { isValid: boolean; error?: string } {
  if (!data || typeof data !== 'object') {
    return { isValid: false, error: 'Response data is missing or invalid' };
  }

  const requiredFields = ['NeedLogin', 'HasAccess', 'TrustedUrl'];
  for (const field of requiredFields) {
    if (!(field in data)) {
      return { isValid: false, error: `Missing required field: ${field}` };
    }
  }

  if (typeof data.NeedLogin !== 'boolean') {
    return { isValid: false, error: 'NeedLogin must be a boolean' };
  }

  if (typeof data.HasAccess !== 'boolean') {
    return { isValid: false, error: 'HasAccess must be a boolean' };
  }

  if (typeof data.TrustedUrl !== 'string' || !data.TrustedUrl) {
    return { isValid: false, error: 'TrustedUrl must be a non-empty string' };
  }

  return { isValid: true };
}

/**
 * Extracts error information from fetch response
 */
export async function extractFetchError(response: Response): Promise<string> {
  try {
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const errorData = await response.json();
      return errorData.message || errorData.error || `HTTP ${response.status}: ${response.statusText}`;
    } else {
      const errorText = await response.text();
      return errorText || `HTTP ${response.status}: ${response.statusText}`;
    }
  } catch (parseError) {
    return `HTTP ${response.status}: ${response.statusText}`;
  }
}

/**
 * Checks if a URL is accessible (basic connectivity test)
 */
export async function checkTableauConnectivity(baseUrl: string): Promise<{ isAccessible: boolean; error?: string }> {
  try {
    // Try to make a simple request to the base URL
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

    const response = await fetch(baseUrl, {
      method: 'HEAD',
      mode: 'no-cors', // Allow cross-origin requests
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    
    return { isAccessible: true };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { isAccessible: false, error: 'Connection timeout' };
    }
    return { 
      isAccessible: false, 
      error: error instanceof Error ? error.message : 'Unknown connectivity error' 
    };
  }
}

/**
 * Logs detailed debugging information for Tableau embedding
 */
export function logTableauDebugInfo(stage: string, data: any) {
  const timestamp = new Date().toISOString();
  console.group(`🔍 Tableau Debug [${timestamp}] - ${stage}`);
  
  if (typeof data === 'object' && data !== null) {
    Object.entries(data).forEach(([key, value]) => {
      console.log(`${key}:`, value);
    });
  } else {
    console.log('Data:', data);
  }
  
  console.groupEnd();
}

/**
 * Checks if the configuration is set up for localhost development
 */
export function isLocalhostEnvironment(baseUrl: string): boolean {
  return baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');
}

/**
 * Provides development-specific error messages and suggestions
 */
export function getTableauErrorSuggestions(error: string, baseUrl: string): string {
  const isLocalhost = isLocalhostEnvironment(baseUrl);
  
  let suggestions = error;
  
  if (isLocalhost) {
    suggestions += '\n\n🔧 Development Environment Suggestions:';
    suggestions += '\n• Ensure your local Tableau server is running on https://tableau.yingfu.cn';
    suggestions += '\n• Verify the API endpoint returns a valid trusted URL format';
    suggestions += '\n• Check that trusted authentication is configured on your Tableau server';
    suggestions += '\n• Confirm the view path format: views/{workbook}/{view}';
  }
  
  if (error.includes('302') || error.includes('redirect')) {
    suggestions += '\n\n🔄 302 Redirect Information:';
    suggestions += '\n• 302 redirects are normal for Tableau trusted authentication';
    suggestions += '\n• The embed should handle this automatically';
    suggestions += '\n• If you see this error, check CORS settings and iframe permissions';
  }
  
  if (error.includes('CORS') || error.includes('cross-origin')) {
    suggestions += '\n\n🌐 CORS Configuration:';
    suggestions += '\n• Add your Next.js development server to Tableau server trusted hosts';
    suggestions += '\n• Configure proper CORS headers on your Tableau server';
    suggestions += '\n• Ensure iframe embedding is allowed';
  }
  
  return suggestions;
}