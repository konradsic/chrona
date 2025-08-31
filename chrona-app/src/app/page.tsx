'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {ModeToggle} from '@/components/mode-toggle';
import { Button } from '@/components/ui/button';
import {Input} from "@/components/ui/input";

export default function Home() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const input = (form.elements.namedItem('snapshot') as HTMLInputElement | null);
    const file = input?.files?.[0];
    if (!file) {
      setError('Please select a JSON file.');
      return;
    }
    try {
      setLoading(true);
      const text = await file.text();
      const json = JSON.parse(text); // validate
      localStorage.setItem('wakatimeSnapshot', JSON.stringify(json));
      router.push('/dashboard');
    } catch (err) {
      console.error(err);
      setError('Invalid JSON file.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex justify-center items-center flex-col gap-5 h-screen relative p-4">
      <h1 className="text-5xl md:text-8xl font-bold text-center">Welcome to Chrona</h1>
      <p className="text-muted-foreground text-center max-w-xl">Your personal, 100% free WakaTime stats dashboard. Upload a JSON snapshot exported from your WakaTime account to view it locally in this browser (stored in localStorage only).</p>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full max-w-xl p-4">
        <Input
          type="file"
          name="snapshot"
          required
          accept="application/json"
        />
        <Button type="submit" disabled={loading}>{loading ? 'Uploading...' : 'Upload JSON'}</Button>
        <Button asChild variant="outline">
          <a href="/dashboard">View Dashboard</a>
        </Button>
      </form>
      {error && <div className="text-destructive text-sm" role="alert">{error}</div>}

      <small className="text-xs text-muted-foreground">Data never leaves your browser. It is saved under localStorage key &quot;wakatimeSnapshot&quot; (clearing site data will remove it).</small>
      <ModeToggle className="absolute top-0 right-0 mt-3 me-3" />
    </main>
  );
}
