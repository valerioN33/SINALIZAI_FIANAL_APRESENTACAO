import { SinalizAiApp } from '@/components/SinalizAiApp';

export const dynamic = 'force-dynamic';

async function getReferenceTimestamp(): Promise<number> {
  return Date.now();
}

export default async function HomePage() {
  const initialNowMs = await getReferenceTimestamp();
  const googleMapsApiKey =
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';
  return (
    <SinalizAiApp
      initialNowMs={initialNowMs}
      googleMapsApiKey={googleMapsApiKey}
    />
  );
}
