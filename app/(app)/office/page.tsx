import CustomOfficeView from './_components/custom-office-view';
import { AGENTS } from './_lib/agents';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'SOC Office',
};

const OfficePage = () => (
  <main className="flex flex-1 flex-col gap-6 px-4 py-6 md:px-8">
    <header className="flex flex-col gap-1">
      <h1 className="font-display text-3xl">SOC Office</h1>
      <p className="text-sm text-muted-foreground">
        {AGENTS.length} agents at their desks. No events yet.
      </p>
    </header>
    <CustomOfficeView />
  </main>
);

export default OfficePage;
