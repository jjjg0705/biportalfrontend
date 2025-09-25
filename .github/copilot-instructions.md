# Copilot Instructions

<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

## Project Overview
This is an OMNI Dashboard application built with Next.js, TypeScript, and Tailwind CSS. The application features a comprehensive dashboard interface with multiple department reports and management tools.

## Key Features
- Dynamic dashboard with API-driven categories and reports
- OMNI and Self-Service tabs that adapt to user permissions and data
- Responsive UI design with dynamic color generation
- Real-time performance metrics and KPI tracking from live API
- SSO authentication with IdentityServer3 integration

## Development Guidelines
- Use TypeScript for type safety
- Follow React hooks patterns and modern React practices
- Utilize Tailwind CSS for styling with consistent design patterns
- Implement responsive design for all components
- Create reusable components for dashboard cards and metrics
- Use proper error handling and loading states
- Follow accessibility best practices
- Ensure all data comes from API endpoints, avoid hardcoding categories or departments
- Use dynamic color generation for consistent UI across different API responses

## Code Style
- Use functional components with hooks
- Implement proper TypeScript interfaces for data structures
- Use descriptive component and variable names
- Keep components focused and single-purpose
- Use Tailwind classes for styling instead of custom CSS when possible
