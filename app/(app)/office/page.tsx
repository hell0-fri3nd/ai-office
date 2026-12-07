import CustomOfficeView from './components/custom-office-view';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AI Office',
};

// The office fills the whole window, like a game screen: the floor is the page, and the title and the
// map controls float over its dark edges.
const OfficePage = () => (
  <main className="relative h-dvh w-full overflow-hidden">
    <CustomOfficeView
      header={
        <header>
          <h1 className="whitespace-nowrap font-display text-2xl md:text-3xl">AI Office</h1>
        </header>
      }
    />
  </main>
);

export default OfficePage;
