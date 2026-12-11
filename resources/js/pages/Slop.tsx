import '../../css/slop.css';
import { Footer } from '../ui/Footer.tsx';
import { FinePrint } from '../ui/slop/FinePrint.tsx';
import { HowItWasMade } from '../ui/slop/HowItWasMade.tsx';
import { HumanMessages } from '../ui/slop/HumanMessages.tsx';
import { Origin } from '../ui/slop/Origin.tsx';
import { Receipts } from '../ui/slop/Receipts.tsx';
import { onGitHub } from '../ui/slop/links.ts';
import { TITLE } from '../ui/slop/titles.ts';
import type { SlopProps } from '../ui/slop/types.ts';

/**
 * The receipts page: an audit of the work the agents did, with the numbers first. It is plain text and tables, and it
 * imports nothing of the game but the footer it shares with it.
 */
export default function Slop({ origin, receipts, lines, ledger, facts }: SlopProps) {
    return (
        <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-6 sm:px-8 sm:py-10">
            <header className="flex flex-col gap-3">
                <a className="text-xs text-dust underline underline-offset-2" href="/">
                    The game
                </a>
                <h1 className={`${TITLE} text-4xl sm:text-6xl`}>AI slop audit</h1>
                <p className="m-0 text-sm text-dust">
                    Every number on this page is read from{' '}
                    <a
                        className="underline underline-offset-2"
                        href={onGitHub('slop/ledger.json')}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        one file
                    </a>{' '}
                    or{' '}
                    <a
                        className="underline underline-offset-2"
                        href={onGitHub('slop/build.json')}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        another
                    </a>
                    .
                </p>
            </header>
            <Origin story={origin} />
            <Receipts receipts={receipts} lines={lines} ledger={ledger} />
            <HumanMessages
                messages={ledger.human_messages.messages}
                approved={ledger.human_messages.approved_for_publication}
            />
            <HowItWasMade facts={facts} />
            <FinePrint />
            <Footer />
        </main>
    );
}
