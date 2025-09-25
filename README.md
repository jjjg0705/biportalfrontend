# OMNI Dashboard

A comprehensive dashboard application built with Next.js, TypeScript, and Tailwind CSS. This application features a modern interface with multiple department reports and management tools.

## Features

- **Dynamic Dashboard**: Fully data-driven dashboard with categories and reports loaded from API
- **Multi-tab Interface**: OMNI and Self-Service tabs with dynamic content per user
- **Modern UI**: Responsive design with Tailwind CSS
- **Real-time Updates**: Performance metrics and KPI tracking from live API data
- **TypeScript**: Full type safety throughout the application
- **Dynamic Categorization**: Categories and colors automatically generated from API response

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4.0
- **Icons**: Lucide React
- **Package Manager**: npm

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Project Structure

```
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
└── components/

```

## Development

The application uses modern React patterns with hooks and functional components. All components are built with TypeScript for type safety and Tailwind CSS for styling.

## Build and Deploy

To build the application for production:

```bash
npm run build
npm start
```

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.
