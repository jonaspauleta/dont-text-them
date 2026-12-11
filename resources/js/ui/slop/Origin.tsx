import { SectionHeading } from './SectionHeading.tsx';

/** How the page opens: the true story, with nothing around it. */
export function Origin({ story }: { story: string }) {
    return (
        <section aria-labelledby="origin" className="flex flex-col gap-3">
            <SectionHeading id="origin">Origin</SectionHeading>
            <p className="m-0 text-lg leading-snug font-bold sm:text-2xl">{story}</p>
        </section>
    );
}
