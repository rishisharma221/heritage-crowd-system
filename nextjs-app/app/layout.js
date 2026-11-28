import './globals.css';

export const metadata = {
  title: 'Heritage Site Crowd Management System',
  description: 'Check crowd levels, book time slots and manage entry at heritage sites.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Young+Serif&family=Figtree:wght@400;500;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
