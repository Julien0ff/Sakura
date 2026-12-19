import { Suspense } from 'react';
import { Replay } from './replay';

export default function ReplayPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <Replay />
    </Suspense>
  );
}
