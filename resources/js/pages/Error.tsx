import { SlopLine } from '../ui/SlopLine.tsx';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-white px-6 text-[#1b1b18]">
            <main className="flex items-center gap-4 text-[#706f6c]">
                <span className="border-r border-[#1b1b18]/10 pr-4 text-lg font-medium text-[#1b1b18]">
                    {error.status}
                </span>
                <p className="text-sm">{error.message}</p>
            </main>
            <SlopLine className="text-[#706f6c]" />
        </div>
    );
}
