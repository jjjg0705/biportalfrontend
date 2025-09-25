export interface DashboardCard {
  id: string;
  title: string;
  description: string;
  linkText?: string;
  category: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  roles: string[];
  departments: string[];
}