import { ExternalLink, Globe } from 'lucide-react';

import { GithubMark, GmailMark, LinkedinMark } from '@/components/custom/custom-brand-icons';
import CustomCurrentYear from '@/components/custom/custom-current-year';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { version } from '@/package.json';

const PORTFOLIO_URL = 'https://hello-friend-00.web.app/';

const SOCIAL_LINKS = [
  {
    name: 'GitHub',
    displayName: 'github.com/hell0-fri3nd',
    url: 'https://github.com/hell0-fri3nd',
    icon: GithubMark,
    isExternal: true,
  },
  {
    name: 'LinkedIn',
    displayName: 'linkedin.com/in/art-lisboa',
    url: 'https://www.linkedin.com/in/art-lisboa',
    icon: LinkedinMark,
    isExternal: true,
  },
  {
    name: 'Email',
    displayName: 'lisboamillen30@gmail.com',
    url: 'mailto:lisboamillen30@gmail.com',
    icon: GmailMark,
    isExternal: false,
  },
] as const;

const PERSON_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Art Lisboa',
  url: 'https://www.linkedin.com/in/art-lisboa',
  sameAs: ['https://github.com/hell0-fri3nd', PORTFOLIO_URL],
  email: 'lisboamillen30@gmail.com',
  jobTitle: 'Full-Stack Developer',
  knowsAbout: [
    'Full-Stack Development',
    'Software Engineer',
    'Next.js',
    'FastAPI',
    'PostgreSQL',
    'Docker',
    'Nginx',
    'LangChain',
    'LangGraph',
    'OpenAI API',
    'Web Development',
    'Software Development',
  ],
};

// shadcn's link button, flush left: no padding or fixed height, the underline only on the words.
const LINK_CLASS = cn(
  buttonVariants({ variant: 'link' }),
  'group h-auto min-h-6 justify-start gap-2 px-0 font-normal whitespace-normal hover:no-underline motion-reduce:transition-none',
);

const EXTERNAL_MARK_CLASS =
  'size-3.75 shrink-0 opacity-0 transition-opacity duration-200 motion-reduce:transition-none group-hover:opacity-100 group-focus-visible:opacity-100';

const CustomFooter = () => (
    <footer className="border-t border-border bg-background">
        <div className="px-4 py-12 md:px-8">

            {/* Main Footer Content */}
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-12">
                <div className="flex flex-col gap-4">
                    <h2 className="font-display text-xl text-foreground">Art Lisboa</h2>
                    <p className="text-sm text-muted-foreground">
                        Full-stack developer building software to simplify and solve everyday challenges through modern web applications.
                    </p>
                    <a
                        href={PORTFOLIO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(LINK_CLASS, 'self-start font-medium text-foreground hover:text-muted-foreground')}
                    >
                        <Globe className="size-4.5 shrink-0" aria-hidden="true" />
                        <span className="group-hover:underline group-focus-visible:underline">View portfolio</span>
                        <span className="sr-only">(opens in a new tab)</span>
                        <ExternalLink className={EXTERNAL_MARK_CLASS} aria-hidden="true" />
                    </a>
                </div>

                <div className="flex flex-col gap-4">
                    <h3 className="font-display text-lg text-foreground">Connect</h3>
                    <nav className="flex flex-col items-start gap-2" aria-label="Social links">
                        {SOCIAL_LINKS.map(({ name, displayName, url, icon: Icon, isExternal }) => (
                        <a
                            key={name}
                            href={url}
                            target={isExternal ? '_blank' : undefined}
                            rel={isExternal ? 'noopener noreferrer' : undefined}
                            className={cn(LINK_CLASS, 'text-muted-foreground hover:text-foreground')}
                        >
                            <Icon className="size-4.5 shrink-0" aria-hidden="true" />
                            <span className="group-hover:underline group-focus-visible:underline">{displayName}</span>
                            {isExternal && (
                            <>
                                <span className="sr-only">({name}, opens in a new tab)</span>
                                <ExternalLink className={EXTERNAL_MARK_CLASS} aria-hidden="true" />
                            </>
                            )}
                        </a>
                        ))}
                    </nav>
                </div>
            </div>
            
            {/* Divider */}
            <Separator className="my-8" />
            
            {/* Bottom Section - Copyright & Version */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-2 text-xs text-muted-foreground">
                <p>
                    © <CustomCurrentYear /> Art Lisboa. <span className="sr-only">All rights reserved.</span>
                </p>
                <p>Built with Next.js, React, Tailwind CSS, shadcn/ui, Zustand and Motion.</p>
                </div>

                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                Version
                <Badge variant="secondary" className="font-mono tabular-nums">v{version}</Badge>
                </p>
            </div>

            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                __html: JSON.stringify(PERSON_JSON_LD).replace(/</g, '\\u003c'),
                }}
            />
        </div>
    </footer>
);

export default CustomFooter;
