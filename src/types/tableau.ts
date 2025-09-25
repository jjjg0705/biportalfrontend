// Tableau embedding types
export interface TableauVizResponse {
  NeedLogin: boolean;
  HasAccess: boolean;
  CanEdit: boolean;
  UserName: string | null;
  OwnerName: string;
  TrustedUrl: string;
}

export interface TableauEmbedConfig {
  reportPath: string;
  width?: string;
  height?: string;
  hideTabs?: boolean;
  hideToolbar?: boolean;
  device?: 'default' | 'desktop' | 'tablet' | 'phone';
}

export interface TableauFilterValue {
  fieldName: string;
  value: string | string[];
}

export interface TableauEventData {
  eventName: string;
  workbook?: any;
  worksheet?: any;
  viz?: any;
}