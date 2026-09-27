import { ScrollViewStyleReset } from "expo-router/html";

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <ScrollViewStyleReset />
        <style>{`
          body { margin: 0; padding: 0; width: 100%; }
          #root { width: 100%; }
        `}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
