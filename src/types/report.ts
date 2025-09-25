export interface ReportParameter {
  name: string;
  group: string;
  filtername: string;
  displayname: string;
  type: 'multiple' | 'single' | 'date' | 'text';
  filters: string[];
  checkedFilters: string[];
  keys: string[] | null;
  displayorder: number;
  value: string;
  valueSQL: string;
  defaultvalue: string;
  callback: string;
  reportpath: string;
  usekey: string;
}

export interface ReportParametersResponse {
  HasError: boolean;
  parameterColumn: number;
  parameterData: ReportParameter[];
}

export interface ReportConfig {
  path: string;
  name: string;
  title: string;
}